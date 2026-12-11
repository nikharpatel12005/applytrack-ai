import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from store import save_application, list_applications, update_application, delete_application, get_dashboard


def get_user_id(event):
    try:
        return event["requestContext"]["authorizer"]["claims"]["sub"]
    except Exception:
        return "user123"


def lambda_handler(event, context):
    user_id = get_user_id(event)
    method = event.get("httpMethod", "GET")
    params = event.get("queryStringParameters") or {}
    path_params = event.get("pathParameters") or {}
    app_id = path_params.get("id")

    if method == "GET" and event.get("path") == "/dashboard":
        return {"statusCode": 200, "body": json.dumps(get_dashboard(user_id))}

    if method == "GET":
        apps = list_applications(user_id, status=params.get("status"), search=params.get("search"))
        return {"statusCode": 200, "body": json.dumps(apps)}

    if method == "POST":
        data = json.loads(event.get("body") or "{}")
        app = save_application(
            data.get("company", ""),
            data.get("role", ""),
            data.get("status", "Applied"),
            data.get("applied_date", "2026-12-10"),
            data.get("deadline", ""),
            user_id=user_id,
        )
        return {"statusCode": 200, "body": json.dumps(app)}

    if method == "PUT" and app_id:
        data = json.loads(event.get("body") or "{}")
        updated = update_application(app_id, data, user_id=user_id)
        if not updated:
            return {"statusCode": 404, "body": json.dumps({"error": "Not found"})}
        return {"statusCode": 200, "body": json.dumps(updated)}

    if method == "DELETE" and app_id:
        deleted = delete_application(app_id, user_id=user_id)
        if not deleted:
            return {"statusCode": 404, "body": json.dumps({"error": "Not found"})}
        return {"statusCode": 200, "body": json.dumps({"deleted": True})}

    return {"statusCode": 400, "body": json.dumps({"error": "Method not supported"})}