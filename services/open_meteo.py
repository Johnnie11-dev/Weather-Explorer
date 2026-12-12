import requests

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
TIMEOUT = 10  # seconds


# raised when a lookup fails, the message is safe to show the user
class WeatherError(Exception):
    pass


# find places by name, also used for the search suggestions
def search_cities(query, count=5):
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


# best match for a name, used when the user searches without picking a suggestion
def find_city(name):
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


# current weather, the next hours and the next 7 days in one request
def get_forecast(latitude, longitude):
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


# daily weather between two dates (YYYY-MM-DD)
def get_history(latitude, longitude, start_date, end_date, timeout=TIMEOUT):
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