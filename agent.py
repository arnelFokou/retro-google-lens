import base64
from groq import Groq
from dotenv import load_dotenv
import os

load_dotenv('.env.secrets')

class Agent():
    def __init__(self):
       self.client = Groq(api_key=os.getenv("GROQ_API_KEY"))


    @staticmethod
    def encode_image_to_base64(image_path):
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode("utf-8")

    @staticmethod
    def read_file(file_path):
        with open(file_path, 'r', encoding='utf-8') as file:
            return file.read()