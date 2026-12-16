import base64
import json

from groq import Groq
from dotenv import load_dotenv
import os
load_dotenv('.env.secrets')


def encode_image_to_base64(image_path):
    with open(image_path, "rb") as image_file:
        return base64.b64encode(image_file.read()).decode("utf-8")

def read_file(file_path):
    with open(file_path, 'r') as file:
        return file.read()

def ask_vlm(image_path):
    client = Groq(api_key=os.getenv("GROQ_API_KEY"))

    completion = client.chat.completions.create(
    model="qwen/qwen3.8-27b",
    response_format = {"type": "json_object"},
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": read_file(file_path = './prompt_agent/vlm_prompt.txt')
                },

                {
                    "type": "image_url",
                    "image_url":{
                        "url" : f"data:image/jpeg;base64,{encode_image_to_base64(image_path = img_path)}"
                    }
                }
            ]     }    ]
    )

    return json.loads(completion.choices[0].message.content)


if __name__ == "__main__" :
    img_path = "./example.png"
    description = ask_vlm(img_path)
    print(description)