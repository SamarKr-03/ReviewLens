# ReviewLens: Consumer Insight Engine for E-commerce Reviews

ReviewLens is a local AI dashboard for turning raw e-commerce reviews into useful consumer insight. It analyzes sentiment, separates positive and negative themes, shows confidence trends, and exports results for reporting.

The project uses FastAPI for the analysis API, React and Vite for the dashboard, HuggingFace Transformers for sentiment classification, scikit-learn for topic extraction, and Recharts for visual analytics.

## Features

- Sentiment analysis with `distilbert-base-uncased-finetuned-sst-2-english`
- Positive, negative, neutral, and total review counts
- Adjustable neutral confidence threshold from `0.50` to `0.99`
- Positive and negative topic groups using `CountVectorizer` unigrams and bigrams
- Behavioral insight summary generated from sentiment and recurring themes
- Sentiment distribution and confidence trend charts
- Per-review sentiment label and confidence table
- CSV export and browser PDF save
- Backend test coverage with `pytest`

## Dashboard Preview

![Dashboard preview](docs/dashboard.png)

## Tech Stack

- Backend: FastAPI, Pydantic, Uvicorn
- AI/NLP: HuggingFace Transformers, PyTorch, scikit-learn
- Frontend: React, Vite, Recharts
- Testing: pytest, FastAPI TestClient

## Project Structure

```text
consumer-insight-engine/
|-- backend/
|   |-- main.py
|   |-- requirements.txt
|   `-- tests/
|       `-- test_main.py
|-- docs/
|   `-- dashboard.png
|-- frontend/
|   |-- src/
|   |   |-- App.jsx
|   |   `-- main.jsx
|   |-- index.html
|   |-- package.json
|   `-- vite.config.js
|-- .gitignore
`-- README.md
```

## Prerequisites

- Python 3
- Node.js and npm
- Internet access on first backend run so Transformers can download the sentiment model

## Backend Setup

```powershell
cd C:\Users\Asus\Desktop\ReviewLens\consumer-insight-engine\backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Open the API docs:

```text
http://localhost:8000/docs
```

## Frontend Setup

```powershell
cd C:\Users\Asus\Desktop\ReviewLens\consumer-insight-engine\frontend
npm.cmd install
npm.cmd run dev
```

Open the dashboard:

```text
http://localhost:5173
```

## Run Tests

```powershell
cd C:\Users\Asus\Desktop\ReviewLens\consumer-insight-engine\backend
.\.venv\Scripts\activate
pytest
```

## API Example

`POST /analyze`

Request:

```json
{
  "reviews": ["Battery life is excellent", "Delivery was painfully slow"],
  "neutral_threshold": 0.6
}
```

Response:

```json
{
  "summary": {
    "positive": 1,
    "negative": 1,
    "neutral": 0,
    "total": 2
  },
  "topics": {
    "positive": ["battery life"],
    "negative": ["delivery slow"]
  },
  "insight": "Customer sentiment is mixed. Key themes: battery life, delivery slow.",
  "neutral_threshold": 0.6,
  "per_review": [
    {
      "review": "Battery life is excellent",
      "label": "positive",
      "confidence": 0.9996
    },
    {
      "review": "Delivery was painfully slow",
      "label": "negative",
      "confidence": 0.9982
    }
  ]
}
```

## Notes

- The backend runs on `http://localhost:8000` by default.
- The frontend runs on `http://localhost:5173` by default.
- The first sentiment analysis request can take longer because the HuggingFace model may need to download and initialize locally.
