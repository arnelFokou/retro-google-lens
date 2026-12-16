# Retro Google Lens

**Montrez une image, l'application vous dit ce que c'est et vous aide à le retrouver sur Google.**

### [Essayer l'application en ligne](https://retro-google-lens.onrender.com/)



![Une image d'Aladdin analysée par l'application : description, confiance de 95 % et lien vers Google](example.png)

## Ce que fait l'application

Vous voyez un objet, un lieu, une œuvre ou un personnage sans savoir le nommer ? Prenez-le en photo ou importez une image. L'application identifie l'élément principal et affiche :

- **une courte description** de ce qu'elle a reconnu ;
- **un niveau de confiance**, pour savoir si le résultat est sûr ou à vérifier ;
- **un lien vers Google Images**, pour retrouver l'élément en un clic.

Elle s'utilise dans le navigateur, sur ordinateur comme sur téléphone, et garde les dernières analyses à portée de main tant que la page reste ouverte.

## Comment ça marche

1. Le navigateur réduit l'image et l'envoie au serveur.
2. Le serveur vérifie l'image, puis la transmet à un modèle d'IA capable de comprendre les images.
3. Le modèle renvoie une requête de recherche précise et un score de confiance.
4. Le serveur en fait un lien Google Images, et l'interface affiche le résultat.

## Choix de conception

- **Précis sans inventer.** Les instructions données au modèle privilégient ce qui est visible, comme un texte, un logo ou une référence. En cas de doute, il doit rester général et baisser son score de confiance.
- **Des erreurs compréhensibles.** Image illisible, quota atteint ou délai dépassé : chaque cas affiche un message clair.
- **Une clé protégée.** La clé d'accès au modèle reste sur le serveur : elle n'est ni envoyée au navigateur, ni présente dans le dépôt.
- **Un comportement testé.** Des tests automatisés couvrent l'API et ses cas d'erreur, en simulant les réponses du modèle.
- **Une interface pour tous.** Elle s'adapte au téléphone, suit le thème clair ou sombre et prend en compte les lecteurs d'écran.

## Technologies

| Partie | Outils |
|---|---|
| Intelligence artificielle | Qwen 3.8 27B, un modèle de vision et de langage, via l'API Groq |
| Serveur | Python, FastAPI |
| Interface | HTML, CSS et JavaScript, sans framework |
| Tests | pytest |
| Hébergement | Render |

## Limites

L'identification dépend de la qualité de l'image et peut se tromper, même avec un score élevé. Le nombre d'analyses est limité par le quota du modèle.

## Auteur

**Arnel Fokou**

- [LinkedIn](https://www.linkedin.com/in/kapoel-fokou)
- [GitHub](https://github.com/arnelFokou)
- [Portfolio](https://arnelfokou.github.io/portfolio/)
