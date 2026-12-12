import requests

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
TIMEOUT = 10  # seconds to wait before giving up


class WeatherError(Exception):
    """Raised when we can't get the weather data we need."""


def search_cities(query, count=5):
    """Find places matching a name, for example while the user is still typing."""
    try:
        response = requests.get(
            GEOCODING_URL,
            params={"name": query, "count": count, "language": "en"},
            timeout=TIMEOUT,
        )
        response.raise_for_status()
    except requests.RequestException:
        raise WeatherError("Could not reach the location service. Try again.")

    results = response.json().get("results") or []
    return [
        {
            "name": place["name"],
            "admin1": place.get("admin1", ""),  # state or region
            "country": place.get("country", ""),
            "latitude": place["latitude"],
            "longitude": place["longitude"],
        }
        for place in results
    ]


def find_city(name):
    """Turn a city name into the best matching place."""
    places = search_cities(name, count=1)
    if not places:
        raise WeatherError(f"No city found for '{name}'.")

    place = places[0]
    return {
        "name": place["name"],
        "country": place["country"],
        "latitude": place["latitude"],
        "longitude": place["longitude"],
    }


def get_forecast(latitude, longitude):
    """Get current conditions, an hourly forecast and a 7-day forecast for a location."""
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day",
        "hourly": "temperature_2m,precipitation_probability,weather_code",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code",
        "timezone": "auto",
    }
    try:
        response = requests.get(FORECAST_URL, params=params, timeout=TIMEOUT)
        response.raise_for_status()
    except requests.RequestException:
        raise WeatherError("Could not reach the weather service. Try again.")

    return response.json()


def get_history(latitude, longitude, start_date, end_date, timeout=TIMEOUT):
    """Get daily weather for a past date range (dates as YYYY-MM-DD)."""
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "start_date": start_date,
        "end_date": end_date,
        "daily": "temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,weather_code",
        "timezone": "auto",
    }
    try:
        response = requests.get(ARCHIVE_URL, params=params, timeout=timeout)
        response.raise_for_status()
    except requests.RequestException:
        raise WeatherError("Could not reach the history service. Try again.")

    return response.json()