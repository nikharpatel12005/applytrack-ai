import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from store import save_application, list_applications

new_app = save_application("Google", "Software Engineer Intern")
print("Saved:", new_app)
print("All my applications:", list_applications())