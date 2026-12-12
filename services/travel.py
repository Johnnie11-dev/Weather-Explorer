# simple comfort score for each month, used by the travel tab

# keep the 18-26 range in sync with script.js
IDEAL_TEMP_LOW = 18  # °C
IDEAL_TEMP_HIGH = 26  # °C
DRY_MONTH_MM = 50  # rain up to this much in a month costs nothing
WET_MONTH_MM = 150  # at this much rain or more the score is halved


# 100 inside the comfortable range, heat drops faster than cold
def temperature_score(temp):
    if temp < IDEAL_TEMP_LOW:
        return max(0, 100 - (IDEAL_TEMP_LOW - temp) * 8)
    if temp > IDEAL_TEMP_HIGH:
        return max(0, 100 - (temp - IDEAL_TEMP_HIGH) * 10)
    return 100


# 1.0 for a dry month, down to 0.0 for a very wet one
def rain_factor(rain_mm):
    if rain_mm <= DRY_MONTH_MM:
        return 1.0
    if rain_mm >= WET_MONTH_MM:
        return 0.0
    return (WET_MONTH_MM - rain_mm) / (WET_MONTH_MM - DRY_MONTH_MM)


def rating_for(score):
    if score >= 75:
        return "great"
    if score >= 55:
        return "good"
    if score >= 35:
        return "fair"
    return "poor"


# temperature sets the base score, rain can cut it in half at most
def add_comfort_scores(months):
    for month in months:
        base = temperature_score(month["avg_temp"])
        score = round(base * (0.5 + 0.5 * rain_factor(month["avg_rain"])))
        month["score"] = score
        month["rating"] = rating_for(score)
    return months