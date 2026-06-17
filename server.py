import os
import re
import json
import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from bs4 import BeautifulSoup
from anthropic import Anthropic
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()
client = Anthropic()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "en-IN,en;q=0.9",
}

class ProductRequest(BaseModel):
    title: str
    detected_price: str
    url: str


def clean_price(text):
    if not text:
        return None
    digits = re.sub(r"[^\d]", "", text)
    return f"₹{int(digits):,}" if digits else None


def search_flipkart(title):
    try:
        query = "+".join(title.split()[:6])
        url = f"https://www.flipkart.com/search?q={query}"
        resp = requests.get(url, headers=HEADERS, timeout=8)
        soup = BeautifulSoup(resp.text, "html.parser")

        price = (
            soup.select_one("._30jeq3._1_WHN1") or
            soup.select_one("._30jeq3") or
            soup.select_one(".Nx9bqj")
        )
        return clean_price(price.text if price else None)
    except Exception:
        return None


def search_myntra(title):
    try:
        query = "+".join(title.split()[:5])
        url = f"https://www.myntra.com/{query.replace('+', '-')}"
        resp = requests.get(url, headers=HEADERS, timeout=8)
        soup = BeautifulSoup(resp.text, "html.parser")

        price = (
            soup.select_one(".pdp-price strong") or
            soup.select_one("span.pdp-mrp") or
            soup.select_one(".product-discountedPrice")
        )
        return clean_price(price.text if price else None)
    except Exception:
        return None


def get_ai_verdict(title, prices):
    try:
        valid = {p["platform"]: p["price"] for p in prices if p["price"]}
        if not valid:
            return {"verdict": "wait", "verdict_text": "No data", "reason": "Could not fetch enough price data to make a recommendation."}

        price_summary = "\n".join([f"- {k}: {v}" for k, v in valid.items()])

        message = client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=200,
            messages=[{
                "role": "user",
                "content": f"""You are a smart shopping assistant for Indian consumers.

Product: {title}

Current prices found:
{price_summary}

Based on this, give a short recommendation. Reply ONLY with valid JSON in this exact format:
{{
  "verdict": "buy" or "wait",
  "verdict_text": "Buy Now" or "Wait for better deal",
  "reason": "One or two sentences max explaining why."
}}"""
            }]
        )

        text = message.content[0].text.strip()
        return json.loads(text)
    except Exception as e:
        return {
            "verdict": "wait",
            "verdict_text": "AI unavailable",
            "reason": "Could not get AI recommendation. Check your API key in .env file."
        }


@app.post("/compare")
async def compare(req: ProductRequest):
    source = "amazon" if "amazon" in req.url else "flipkart" if "flipkart" in req.url else "myntra"

    amazon_price   = req.detected_price if source == "amazon"   else None
    flipkart_price = req.detected_price if source == "flipkart" else search_flipkart(req.title)
    myntra_price   = req.detected_price if source == "myntra"   else search_myntra(req.title)

    prices = [
        {"platform": "Amazon",   "price": clean_price(amazon_price)},
        {"platform": "Flipkart", "price": flipkart_price},
        {"platform": "Myntra",   "price": myntra_price},
    ]

    verdict = get_ai_verdict(req.title, prices)

    return {
        "prices": prices,
        **verdict
    }


@app.get("/")
def health():
    return {"status": "BestDeal AI backend running"}