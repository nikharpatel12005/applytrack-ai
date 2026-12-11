import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from app import lambda_handler

print("GET first:")
print(lambda_handler({"httpMethod": "GET"}, None))

print("\nPOST Microsoft:")
post_event = {
    "httpMethod": "POST",
    "body": json.dumps({
        "company": "Microsoft",
        "role": "SDE Intern",
        "status": "Applied",
        "applied_date": "2026-12-10",
        "deadline": "2026-12-22"
    }),
}
print(lambda_handler(post_event, None))

print("\nGET again:")
print(lambda_handler({"httpMethod": "GET"}, None))