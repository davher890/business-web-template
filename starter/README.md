# Web de NOMBRE-COMERCIO

Este repo **solo contiene los datos del comercio**:

- `src/data/negocio.json`: todo el contenido (textos, servicios, horario, colores…).
- `src/data/negocio.<idioma>.json`: traducciones (opcional).
- `public/fotos/`: logo, portada y galería.

El diseño y el código vienen del paquete [`business-web-template`](https://github.com/davher890/business-web-template). La documentación completa de cada campo, el despliegue y la checklist están en su README.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
```

Para actualizar a la última versión de la plantilla dentro de la misma versión mayor:

```bash
npm update business-web-template
```
