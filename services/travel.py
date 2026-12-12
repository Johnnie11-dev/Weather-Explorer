"""A simple score for how comfortable a month is for a visit."""

# The comfort rules. The Travel tab in script.js mentions the 18-26 range, so keep them in sync.
IDEAL_TEMP_LOW = 18  # °C, the comfortable range starts here
IDEAL_TEMP_HIGH = 26  # °C, and ends here
DRY_MONTH_MM = 50  # up to this much rain in a month costs nothing
WET_MONTH_MM = 150  # at or above this much rain, the score is halved


def temperature_score(temp):
    """100 inside the comfortable range, falling off outside it (heat falls faster than cold)."""
    if temp < IDEAL_TEMP_LOW:
        return max(0, 100 - (IDEAL_TEMP_LOW - temp) * 8)
    if temp > IDEAL_TEMP_HIGH:
        return max(0, 100 - (temp - IDEAL_TEMP_HIGH) * 10)
    return 100


def rain_factor(rain_mm):
    """1.0 for a dry month, falling to 0.0 for a very wet one."""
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


def add_comfort_scores(months):
    """Add a 0-100 score and a rating to each month. Temperature sets the base, rain can halve it."""
    for month in months:
        base = temperature_score(month["avg_temp"])
        score = round(base * (0.5 + 0.5 * rain_factor(month["avg_rain"])))
        month["score"] = score
        month["rating"] = rating_for(score)
    return months