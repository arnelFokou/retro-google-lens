import json

from agent import Agent

class GoogleLensVlmAgent(Agent):
    def __init__(self):
        super().__init__()

    def ask_vlm(self,image_path):
        completion = self.client.chat.completions.create(
        model="qwen/qwen3.8-27b",
        response_format = {"type": "json_object"},
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": Agent.read_file(file_path = './prompt_agent/vlm_prompt.txt')
                    },

                    {
                        "type": "image_url",
                        "image_url":{
                            "url" : f"data:image/jpeg;base64,{Agent.encode_image_to_base64(image_path = img_path)}"
                        }
                    }
                ]     }    ]
        )

        return json.loads(completion.choices[0].message.content)


if __name__ == "__main__" :
    img_path = "./example.png"
    
    description = GoogleLensVlmAgent().ask_vlm(img_path)
    print(description)