/* Los scripts de public/ se cargan con <script> y dejan su módulo en window (Estados, Compat, Region…). Los que también
   usa el servidor tienen una rama para Node y otra para el navegador; aquí se declara que en el navegador window puede
   llevar esos nombres. No describe sus tipos: el chequeo de tipos cubre el código del servidor (lib/, api/). */
interface Window { [nombre: string]: any }
