# Prisma 360

Demo de Dejoco Arts. Nara és una protagonista adulta dibuixada en pixel art en una sala 3D buida amb focus dinàmics i vuit angles de visió. La càmera gira al seu voltant i cada canvi de vista selecciona un fotograma sencer del PNG corresponent.

- **WASD o fletxes** per moure’t en relació amb la càmera. **Majúscules** per córrer i **Espai** per saltar.
- Mantén premuda **C** per ajupir-te. Prem **X** per esquivar en la direcció del moviment o, si estàs quiet, en la direcció de la mirada.
- **Arrossega** l’escena o fes servir **Q / E** per girar la càmera. **R** la restableix.
- En una pantalla tàctil, fes servir el joystick i els botons **Corre**, **Salta**, **Ajup-te** i **Esquiva**. El botó **Ajup-te** activa i desactiva la postura.

## Animacions

| Moviment | Fotogrames per angle |
| --- | ---: |
| Repòs | 8 |
| Caminar | 16 |
| Córrer | 16 |
| Saltar | 15 |
| Ajupir-se | 7 |
| Esquivar | 7 |

Els sis atles PNG tenen 552 cel·les transparents de 160 × 192 píxels. Cada fila conté els vuit angles en passos de 45°. Els fotogrames intermedis es generen abans de publicar els atles. El salt enllaça preparació, impuls, fase aèria i aterratge. Ajupir-se inclou una baixada, una postura sostinguda i una pujada.

## Desenvolupament

Executa `python -m http.server 8000` i obre `http://localhost:8000`. La demo es publica directament des de l’arrel de `main` amb GitHub Pages. Three.js es carrega des de jsDelivr amb una versió fixada. En dispositius sense WebGL 2, l’escena conserva la projecció 3D i els controls amb un renderitzador Canvas.
