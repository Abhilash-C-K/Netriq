"""
NETRIQ V2
Analytics Aggregation Service
"""

from datetime import datetime, timedelta
from src.database.database import threat_collection


def get_summary_stats():
    """
    Returns general stats for network statistics KPI cards
    and attack types distribution from MongoDB.
    """
    if threat_collection is None:
        return {
            "today_threats": 0,
            "this_week": 0,
            "this_month": 0,
            "avg_confidence": 0.0,
            "most_active_device": "None",
            "highest_risk_score": 0.0,
            "attack_types": {}
        }

    from datetime import timezone
    local_now = datetime.now().astimezone()
    local_start_of_today = datetime(local_now.year, local_now.month, local_now.day, tzinfo=local_now.tzinfo)
    local_start_of_week = local_start_of_today - timedelta(days=local_now.weekday())
    local_start_of_month = datetime(local_now.year, local_now.month, 1, tzinfo=local_now.tzinfo)

    start_of_today = local_start_of_today.astimezone(timezone.utc).replace(tzinfo=None)
    start_of_week = local_start_of_week.astimezone(timezone.utc).replace(tzinfo=None)
    start_of_month = local_start_of_month.astimezone(timezone.utc).replace(tzinfo=None)

    # 1. Today's Threats
    today_threats = threat_collection.count_documents({
        "prediction": "Attack",
        "timestamp": {"$gte": start_of_today}
    })

    # 2. This Week's Threats
    this_week = threat_collection.count_documents({
        "prediction": "Attack",
        "timestamp": {"$gte": start_of_week}
    })

    # 3. This Month's Threats
    this_month = threat_collection.count_documents({
        "prediction": "Attack",
        "timestamp": {"$gte": start_of_month}
    })

    # 4. Average Confidence & Highest Risk Score
    pipeline_stats = [
        {
            "$group": {
                "_id": None,
                "avg_conf": {"$avg": "$confidence"},
                "max_risk": {"$max": "$risk_score"}
            }
        }
    ]
    stats_res = list(threat_collection.aggregate(pipeline_stats))
    avg_confidence = 0.0
    highest_risk_score = 0.0
    if stats_res:
        avg_confidence = round(stats_res[0].get("avg_conf") or 0.0, 2)
        highest_risk_score = round(stats_res[0].get("max_risk") or 0.0, 2)

    # 5. Most Active Device (Destination IP with the highest total logs)
    pipeline_device = [
        {"$group": {"_id": "$destination_ip", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 1}
    ]
    device_res = list(threat_collection.aggregate(pipeline_device))
    most_active_device = device_res[0]["_id"] if device_res else "None"

    return {
        "today_threats": today_threats,
        "this_week": this_week,
        "this_month": this_month,
        "avg_confidence": avg_confidence,
        "most_active_device": most_active_device,
        "highest_risk_score": highest_risk_score
    }


def get_severity_distribution():
    """
    Returns severity counts for severity donut chart.
    """
    if threat_collection is None:
        return {
            "Critical": 0,
            "High": 0,
            "Medium": 0,
            "Low": 0,
            "Normal": 0
        }

    pipeline = [
        {"$group": {"_id": "$severity", "count": {"$sum": 1}}}
    ]
    res = list(threat_collection.aggregate(pipeline))

    dist = {
        "Critical": 0,
        "High": 0,
        "Medium": 0,
        "Low": 0,
        "Normal": 0
    }

    for item in res:
        sev = item["_id"]
        count = item["count"]
        if not sev:
            dist["Normal"] += count
        else:
            sev_lower = sev.lower()
            if sev_lower == "critical":
                dist["Critical"] = count
            elif sev_lower == "high":
                dist["High"] = count
            elif sev_lower == "medium":
                dist["Medium"] = count
            elif sev_lower == "low":
                dist["Low"] = count
            else:
                dist["Normal"] += count

    return dist


def get_top_ips(limit=5):
    """
    Returns top attacking IPs based on Attack logs.
    """
    if threat_collection is None:
        return []

    pipeline = [
        {"$match": {"prediction": "Attack"}},
        {"$group": {"_id": "$source_ip", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": limit}
    ]
    res = list(threat_collection.aggregate(pipeline))

    return [{"ip": item["_id"], "count": item["count"]} for item in res if item["_id"]]


def get_attack_trends(days=7):
    """
    Returns daily attack count for the last N days.
    """
    if threat_collection is None:
        return []

    from datetime import timezone
    # Get local timezone offset (e.g. +0530 -> +05:30)
    offset_str = datetime.now().astimezone().strftime("%z")
    if offset_str and len(offset_str) == 5:
        tz_offset = offset_str[:3] + ":" + offset_str[3:]
    else:
        tz_offset = "UTC"

    local_now = datetime.now().astimezone()
    local_start_of_today = datetime(local_now.year, local_now.month, local_now.day, tzinfo=local_now.tzinfo)
    local_start_date = local_start_of_today - timedelta(days=days - 1)
    
    # Convert start date to UTC for MongoDB queries
    start_date_utc = local_start_date.astimezone(timezone.utc).replace(tzinfo=None)

    pipeline = [
        {
            "$match": {
                "prediction": "Attack",
                "timestamp": {"$gte": start_date_utc}
            }
        },
        {
            "$project": {
                "day_str": {
                    "$dateToString": {
                        "format": "%Y-%m-%d",
                        "date": "$timestamp",
                        "timezone": tz_offset
                    }
                }
            }
        },
        {
            "$group": {
                "_id": "$day_str",
                "count": {"$sum": 1}
            }
        },
        {"$sort": {"_id": 1}}
    ]
    res = list(threat_collection.aggregate(pipeline))
    res_dict = {item["_id"]: item["count"] for item in res}

    trends = []
    for i in range(days):
        day_date = local_start_date + timedelta(days=i)
        day_str = day_date.strftime("%Y-%m-%d")
        day_name = day_date.strftime("%a")  # e.g., Mon, Tue
        trends.append({
            "date": day_str,
            "day": day_name,
            "count": res_dict.get(day_str, 0)
        })

    return trends


def get_attack_categories():
    """
    Returns attack categories counts for horizontal bar chart.
    """
    if threat_collection is None:
        return {}

    pipeline = [
        {
            "$match": {
                "prediction": "Attack",
                "attack_type": {
                    "$exists": True,
                    "$nin": [None, "", "nan", "None", "Normal", "normal"]
                }
            }
        },
        {"$group": {"_id": "$attack_type", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}}
    ]
    res = list(threat_collection.aggregate(pipeline))
    return {item["_id"]: item["count"] for item in res}

