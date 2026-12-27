# Ventas a Beneficio — Mini App

Aplicación web responsive (mobile-first) para gestionar ventas solidarias / a beneficio, iniciando con un ejemplo completo de **Venta de Empanadas a Beneficio**.

## Funcionalidades
- **Resumen / Balance**: Recaudado, gastado en insumos, ganancia proyectada, totales de producción (cocidas vs crudas), gastos por organizador e historial de movimientos.
- **Compras e Insumos**: Lista de materiales con estado *Por comprar* → *Comprado*, registro obligatorio del monto gastado, organizador que compró, medio de pago e historial auditable por ítem.
- **Clientes y Pedidos**: Carga rápida con nombre, teléfono (WhatsApp/Llamar), dirección, docenas o medias docenas, crudas o cocidas, pagos parciales/totales y filtros.
- **Modo Repartidor**: Vista optimizada para celular con direcciones, botón individual y ruta multi-parada en **Google Maps**, aviso rápido por WhatsApp y registro de entrega, cobro y observaciones.

## Desarrollo local
```bash
npm install
npm run dev
```

## Publicación en GitHub Pages
Incluye el workflow `.github/workflows/deploy.yml` para publicar automáticamente al hacer push a `main` (habilitar *Settings → Pages → Source: GitHub Actions*).
