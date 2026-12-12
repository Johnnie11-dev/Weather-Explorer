from datetime import date, datetime, timedelta

from flask import Flask, jsonify, render_template, request

from services.open_meteo import (
    WeatherError,
    find_city,
    get_forecast,
    get_history,
    search_cities,
)
from services.trends import get_trends

app = Flask(__name__)

ARCHIVE_START = date(1940, 1, 1)  # earliest date the history data covers
ARCHIVE_DELAY_DAYS = 5  # the newest days aren't in the archive yet
MAX_RANGE_DAYS = 366  # longest range allowed in one history request
ALLOWED_TREND_YEARS = (5, 10, 20, 30)


def read_coordinates():
    """Read and check lat/lon from the web address. Returns None if they're not valid."""
    try:
        latitude = float(request.args.get("lat", ""))
        longitude = float(request.args.get("lon", ""))
    except ValueError:
        return None

    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        return None

    return latitude, longitude


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/suggest")
def suggest():
    query = request.args.get("q", "").strip()
    if len(query) < 2:
        return jsonify({"suggestions": []})

    try:
        suggestions = search_cities(query)
    except WeatherError as error:
        return jsonify({"error": str(error)}), 404

    return jsonify({"suggestions": suggestions})


@app.route("/api/weather")
def weather():
    city = request.args.get("city", "").strip()
    coordinates = read_coordinates()

    try:
        if city:
            place = find_city(city)
            place["named"] = True
        elif coordinates is not None:
            # A picked suggestion or the "use my location" button sends coordinates instead
            latitude, longitude = coordinates
            name = request.args.get("name", "").strip()[:100]
            country = request.args.get("country", "").strip()[:100]
            place = {
                "name": name or f"Your location ({latitude:.2f}, {longitude:.2f})",
                "country": country if name else "",
                "latitude": latitude,
                "longitude": longitude,
                "named": bool(name),  # a bare "your location" can't be used for booking links
            }
        else:
            return jsonify({"error": "Please enter a city name."}), 400

        forecast = get_forecast(place["latitude"], place["longitude"])
    except WeatherError as error:
        return jsonify({"error": str(error)}), 404

    return jsonify({"place": place, "forecast": forecast})


@app.route("/api/history")
def history():
    coordinates = read_coordinates()
    if coordinates is None:
        return jsonify({"error": "Search for a city first."}), 400

    # Check the dates before calling the API
    try:
        start = datetime.strptime(request.args.get("start", ""), "%Y-%m-%d").date()
        end = datetime.strptime(request.args.get("end", ""), "%Y-%m-%d").date()
    except ValueError:
        return jsonify({"error": "Please choose a valid start and end date."}), 400

    latest = date.today() - timedelta(days=ARCHIVE_DELAY_DAYS)

    if start > end:
        return jsonify({"error": "The start date must be before the end date."}), 400
    if start < ARCHIVE_START:
        return jsonify({"error": "History data starts in 1940."}), 400
    if end > latest:
        return jsonify({"error": f"Past weather is available up to {latest}."}), 400
    if (end - start).days > MAX_RANGE_DAYS:
        return jsonify({"error": "Please choose a range of one year or less."}), 400

    try:
        data = get_history(*coordinates, start.isoformat(), end.isoformat())
    except WeatherError as error:
        return jsonify({"error": str(error)}), 404

    return jsonify({"history": data})


@app.route("/api/trends")
def trends():
    coordinates = read_coordinates()
    if coordinates is None:
        return jsonify({"error": "Search for a city first."}), 400

    try:
        years = int(request.args.get("years", "10"))
    except ValueError:
        years = 0

    if years not in ALLOWED_TREND_YEARS:
        return jsonify({"error": "Please choose 5, 10, 20 or 30 years."}), 400

    try:
        data = get_trends(*coordinates, years)
    except WeatherError as error:
        return jsonify({"error": str(error)}), 404

    return jsonify({"trends": data})


if __name__ == "__main__":
    app.run(debug=True)