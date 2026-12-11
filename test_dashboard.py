import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from app import lambda_handler

# Add one more application, so we have 2 to count
print("POST Amazon Offer:")
print(lambda_handler({
    "httpMethod": "POST",
    "body": json.dumps({
        "company": "Amazon",
        "role": "SDE Intern",
        "status": "Offer",
        "applied_date": "2026-12-08",
        "deadline": "2026-12-15"
    }),
}, None))

print("\nGET /dashboard:")
print(lambda_handler({"httpMethod": "GET", "path": "/dashboard"}, None))