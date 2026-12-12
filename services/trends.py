from collections import defaultdict
from datetime import date, timedelta
from statistics import mean

from services.open_meteo import WeatherError, get_history
from services.travel import add_comfort_scores

ARCHIVE_DELAY_DAYS = 5  # the newest days aren't in the archive yet
TRENDS_TIMEOUT = 40  # long periods are bigger downloads, so wait longer


def get_trends(latitude, longitude, years):
    """Summarise the last `years` complete calendar years of weather."""
    # Use whole years only, so every year in the chart is a fair comparison
    last_year = (date.today() - timedelta(days=ARCHIVE_DELAY_DAYS)).year - 1
    first_year = last_year - years + 1

    data = get_history(
        latitude,
        longitude,
        date(first_year, 1, 1).isoformat(),
        date(last_year, 12, 31).isoformat(),
        timeout=TRENDS_TIMEOUT,
    )

    daily = data.get("daily")
    if not daily:
        raise WeatherError("No climate data is available for this location.")

    month_temps = defaultdict(list)  # month number -> every daily mean temperature
    year_temps = defaultdict(list)  # year -> every daily mean temperature
    month_rain = defaultdict(float)  # (year, month) -> total rain that month

    for day, temp, rain in zip(
        daily["time"], daily["temperature_2m_mean"], daily["precipitation_sum"]
    ):
        year = int(day[:4])
        month = int(day[5:7])
        if temp is not None:
            month_temps[month].append(temp)
            year_temps[year].append(temp)
        if rain is not None:
            month_rain[(year, month)] += rain

    # Typical rain for a calendar month = the average of that month's totals across the years
    rain_by_month = defaultdict(list)
    for (year, month), total in month_rain.items():
        rain_by_month[month].append(total)

    months = [
        {
            "month": month,
            "avg_temp": round(mean(month_temps[month]), 1),
            "avg_rain": round(mean(rain_by_month[month]), 1) if rain_by_month[month] else 0,
        }
        for month in range(1, 13)
        if month_temps[month]
    ]
    yearly = [
        {"year": year, "avg_temp": round(mean(temps), 1)}
        for year, temps in sorted(year_temps.items())
    ]

    if not months or not yearly:
        raise WeatherError("No climate data is available for this location.")

    # Rate every month for travel comfort (used by the Travel tab)
    add_comfort_scores(months)

    return {"first_year": first_year, "last_year": last_year, "months": months, "years": yearly}