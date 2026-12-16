import json
from urllib.parse import urlencode

from agent import Agent

class GoogleLensVlmAgent(Agent):
    def __init__(self):
        super().__init__()

    def ask_vlm(self,image_path):
        completion = self.client.chat.completions.create(
        model="qwen/qwen3.8-27b",
        temperature = 0,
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
                            "url" : f"data:image/jpeg;base64,{Agent.encode_image_to_base64(image_path = image_path)}"
                        }
                    }
                ]     }    ]
        )

        return json.loads(completion.choices[0].message.content)

    def get_search_url(self, image_path):
        """Renvoie la requête, la confiance et l'URL Google Images."""
        resultat = self.ask_vlm(image_path)
        google_research = resultat["requete_recherche"]
        confiance = resultat["confiance"]
        params = {"q": google_research, "udm": 2}  # udm=2 : onglet Images
        url = f"https://www.google.com/search?{urlencode(params)}"
        return google_research, confiance, url
    
    


if __name__ == "__main__" :
    img_path = "./example.png"
    
    description = GoogleLensVlmAgent().get_search_url(img_path)
    print(description)