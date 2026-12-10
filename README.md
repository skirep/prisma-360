# Prisma 360

Demo de Dejoco Arts. Nara és una protagonista adulta dibuixada en pixel art en una sala 3D buida amb focus dinàmics i vuit angles de visió. La càmera gira al seu voltant i cada canvi de vista selecciona un fotograma sencer del PNG corresponent.

- **WASD o fletxes** per moure’t en relació amb la càmera. **Majúscules** per córrer i **Espai** per saltar.
- **Arrossega** l’escena o fes servir **Q / E** per girar la càmera. **R** la restableix.
- En una pantalla tàctil, fes servir el joystick, els botons **Corre / Salta** i arrossega la resta de la pantalla.

## Desenvolupament

Executa `python -m http.server 8000` i obre `http://localhost:8000`. La demo es publica directament des de l’arrel de `main` amb GitHub Pages. Three.js es carrega des de jsDelivr amb una versió fixada. En dispositius sense WebGL 2, l’escena conserva la projecció 3D i els controls amb un renderitzador Canvas.

Els quatre atles PNG tenen cel·les transparents de 160 × 192 píxels. Cada fila conté els vuit angles en passos de 45°. Cada atles conté quatre poses de cos sencer per angle. Les vistes obliqües i laterals de l’esquerra són el mirall de les de la dreta. El salt encadena la preparació, l’impuls, el punt més alt i l’aterratge.
