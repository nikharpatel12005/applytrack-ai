import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from app import lambda_handler

# 1. Change Microsoft to Interview
print("PUT Microsoft to Interview:")
print(lambda_handler({
    "httpMethod": "PUT",
    "pathParameters": {"id": "app-86444690"},
    "body": json.dumps({"status": "Interview"})
}, None))

# 2. Filter by status=Interview - should show only Microsoft
print("\nGET ?status=Interview:")
print(lambda_handler({
    "httpMethod": "GET",
    "queryStringParameters": {"status": "Interview"}
}, None))

# 3. Search for Google - should show only Google
print("\nGET ?search=Google:")
print(lambda_handler({
    "httpMethod": "GET",
    "queryStringParameters": {"search": "Google"}
}, None))

# 4. Delete Google
print("\nDELETE Google:")
print(lambda_handler({
    "httpMethod": "DELETE",
    "pathParameters": {"id": "app-acb3f7eb"}
}, None))

# 5. Final list - should show only Microsoft
print("\nGET all:")
print(lambda_handler({"httpMethod": "GET"}, None))