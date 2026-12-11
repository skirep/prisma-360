# Prisma 360

Demo de Dejoco Arts. Nara és una protagonista adulta dibuixada en pixel art en un laberint 3D amb parets il·luminades i vuit angles de visió. La càmera gira al seu voltant i cada canvi de vista selecciona un fotograma sencer del PNG corresponent.

- **WASD o fletxes** per moure’t en relació amb la càmera. **Majúscules** per córrer i **Espai** per saltar.
- Mantén premuda **C** per ajupir-te. Prem **X** per esquivar en la direcció del moviment o, si estàs quiet, en la direcció de la mirada.
- **Arrossega** l’escena o fes servir **Q / E** per girar la càmera. Acosta-la o allunya-la amb la roda del ratolí, les tecles **+ / −**, els botons **+ / −** o amb una pinça de dos dits. **R** la restableix.
- En una pantalla tàctil, fes servir el joystick i els botons **Corre**, **Salta**, **Ajup-te** i **Esquiva**. El botó **Ajup-te** activa i desactiva la postura.

El laberint té 7 × 7 cel·les i un recorregut fins al cercle daurat de sortida. Els personatges i els projectils xoquen amb les parets interiors.

## Animacions

| Moviment | Fotogrames per angle |
| --- | ---: |
| Repòs | 8 |
| Caminar | 8 |
| Córrer | 16 |
| Saltar | 15 |
| Ajupir-se | 7 |
| Esquivar | 7 |
| Disparar | 2 |

Els atles PNG de la Nara fan servir cel·les transparents de 160 × 192 píxels. Cada fila conté els vuit angles en passos de 45°. Els fotogrames intermedis es generen abans de publicar els atles. El salt enllaça preparació, impuls, fase aèria i aterratge. Ajupir-se inclou una baixada, una postura sostinguda i una pujada.

## Desenvolupament

Executa `python -m http.server 8000` i obre `http://localhost:8000`. La demo es publica directament des de l’arrel de `main` amb GitHub Pages. Three.js es carrega des de jsDelivr amb una versió fixada. En dispositius sense WebGL 2, l’escena conserva la projecció 3D i els controls amb un renderitzador Canvas.

## Personatges i dispars

Tria **Nara** o **Kael** des del selector de la capçalera. Tots dos poden caminar, córrer, saltar, ajupir-se i esquivar. El cicle de caminar té vuit poses de cos sencer per angle i el seu avanç depèn del desplaçament del personatge.

Prem o mantén **F** per disparar projectils d’energia en la direcció de la mirada. El personatge planta els peus un instant i el projectil surt de l’emissor amb els braços estesos. Si dispares durant un salt o una esquiva, el tret surt quan tornes a estar dret. En una pantalla tàctil, fes servir **Dispara**. Els projectils s’aturen a les parets amb un flaix. La Nara dispara en turquesa i en Kael, en ambre.
