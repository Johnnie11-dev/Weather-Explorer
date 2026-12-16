# Weather Explorer

A weather website for looking up any city in the world: live forecasts, past weather going back to 1940, long-term climate trends, and a simple guide to the best time to visit.



## Features

- **Forecast:** current conditions with a live local clock, the next 24 hours, and a 7-day outlook
- **Smart search:** city suggestions as you type, or use your device's location
- **Past weather:** pick any date range (up to one year at a time, from 1940 to about 5 days ago) and get a summary plus a day-by-day table
- **Climate trends:** average temperature and rainfall by month, and temperature by year, over the last 5, 10, 20 or 30 years
- **Travel hint:** each month rated from "great" to "poor" using a simple comfort score based on temperature and rainfall, with a link out to a hotel booking site
- **Comfort touches:** °C / °F switch, light and dark themes, and a weather card whose colors follow the conditions and the time of day

## Built with

- **Backend:** Python and Flask
- **Frontend:** HTML, CSS and vanilla JavaScript, with [Chart.js](https://www.chartjs.org/) for the charts
- **Data:** the [Open-Meteo](https://open-meteo.com/) forecast, historical weather and geocoding APIs (no API key needed)

## Running it locally

You need Python 3.9 or newer.

```bash
git clone https://github.com/YOUR_USERNAME/weather-explorer.git
cd weather-explorer
python3 -m venv venv
source venv/bin/activate        # on Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5000 in your browser. The charts load Chart.js from a CDN, so you need an internet connection.

## Project structure

```
weather-explorer/
├── app.py                  # Flask app and API routes
├── requirements.txt
├── services/
│   ├── open_meteo.py       # talks to the Open-Meteo APIs
│   ├── trends.py           # turns years of daily data into monthly and yearly summaries
│   └── travel.py           # the travel comfort score
├── templates/
│   └── index.html
└── static/
    ├── css/style.css
    └── js/script.js
```

## How the travel comfort score works

Each month gets a score from 0 to 100:

- **Temperature sets the base.** An average of 18–26 °C scores 100, and the score drops as it gets colder or hotter (heat is penalized more).
- **Rain can lower it by up to half.** Up to 50 mm a month costs nothing; 150 mm or more halves the score.

It is deliberately simple. It uses average temperature and rainfall only, and does not account for crowds, prices, humidity or local events. The thresholds are at the top of `services/travel.py` if you want to tune them.

## Configuration

The hotel button opens SafariBnB's public explore page (`BOOKING_URL` at the top of `static/js/script.js`). The link carries the destination, coordinates, the next good travel month and `src=weather-explorer`, for example `https://safaribnb.co.ke/explore?destination=Nairobi, Kenya&lat=-1.2864&lon=36.8172&month=7&src=weather-explorer`.

## Roadmap

- Longer date ranges for past weather
- A section on notable weather events and the response to them
- Deploying it online
- ~~A real booking-partner integration~~ (links to SafariBnB explore)

## Credits

- Inspired by the developer behind [cnbcode.com](https://cnbcode.com) ([guy-with-a-cool-terminal](https://github.com/guy-with-a-cool-terminal) on GitHub).
- Weather data by [Open-Meteo.com](https://open-meteo.com/).

