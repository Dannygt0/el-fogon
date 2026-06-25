# El Fogón · Comedor digital
 
Simulador interactivo del proceso de pedidos de un restaurante de cocina
guatemalteca. Recrea el circuito completo de un sistema real: el cliente inicia
sesión, explora el menú, consulta la ficha de cada platillo, arma su pedido,
indica alergias, elige el tipo de servicio, confirma y recibe su comanda. Cada
pedido queda registrado en un historial.
 
Proyecto final del curso de JavaScript / desarrollo frontend.
 
**Demo en vivo:** https://dannygt0.github.io/el-fogon/
 
## Funcionalidades
 
- Inicio de sesión y registro con email y contraseña.
- Menú cargado dinámicamente desde un archivo JSON.
- Imágenes reales de cada platillo traídas desde una API.
- Ficha de detalle por platillo: historia, ingredientes y alérgenos.
- Búsqueda en vivo, filtro por categoría y ordenamiento por nombre o precio.
- Carrito con control de cantidades y cálculo de subtotal, cargo y total.
- Dos tipos de servicio: en el local (servicio 10 %) o para llevar (empaque).
- Campo de alergias o notas que viaja con el pedido.
- Confirmación del pedido y ticket final con número y tiempo estimado.
- Historial de pedidos por usuario.
- Diseño responsive (en móvil el pedido se abre como hoja inferior).
## Tecnologías
 
| Tecnología | Rol en el proyecto |
|------------|--------------------|
| HTML + JavaScript | Estructura y lógica de la aplicación |
| `fetch` + `data/menu.json` | Carga del menú (array de objetos) |
| Tailwind CSS v4 | Framework de estilos (Play CDN) |
| SweetAlert2 | Diálogos del pedido (sin `alert`/`confirm`/`prompt`) |
| Unsplash API | Imágenes de los platillos |
| Supabase Auth | Inicio de sesión con email y contraseña |
| Supabase (base de datos) | Historial de pedidos por usuario |
| localStorage | Carrito en progreso y caché de imágenes |
 
Métodos de arrays usados a lo largo del código: `map`, `filter`, `reduce`,
`find` y `sort`. El proyecto no utiliza mensajes en consola.
 
## El circuito de negocio
 
```
Iniciar sesión → Explorar menú → Ver ficha del platillo → Agregar al pedido
→ Elegir servicio y datos → Confirmar → Ticket → Historial
```
 
## Estructura del proyecto
 
```
el-fogon/
├── index.html      Estructura de la página y carga de librerías
├── styles.css      Detalles de estilo propios (ticket, estados activos)
├── app.js          Lógica de la aplicación
├── config.js       Llaves de Unsplash y Supabase
└── data/
    └── menu.json   Datos del menú (array de objetos)
```
 
## Cómo ejecutarlo en local
 
Como la app usa `fetch`, debe servirse desde un servidor local (no funciona
abriendo `index.html` con doble clic).
 
- **Live Server (VS Code):** clic derecho sobre `index.html` → *Open with Live Server*.
- **Python:** `python -m http.server 8000` y abrir `http://localhost:8000`.
La app funciona desde el primer momento: sin llaves, las imágenes muestran un
placeholder y se entra sin login. Al configurar las llaves se activan las
imágenes reales y el inicio de sesión.
 
## Configuración (`config.js`)
 
### Unsplash (imágenes)
1. Crear una cuenta en https://unsplash.com/developers
2. Crear una aplicación y copiar el **Access Key**.
3. Pegarlo en `UNSPLASH_ACCESS_KEY`.
### Supabase (login + historial)
1. Crear un proyecto en https://supabase.com
2. En *Project Settings → API* copiar la **Project URL** y la **anon/publishable key**;
   pegarlas en `SUPABASE_URL` y `SUPABASE_ANON_KEY`.
3. En *Authentication → Providers → Email*, dejar **Email** habilitado y, para la
   demo, desactivar **Confirm email**.
4. En *SQL Editor*, crear la tabla del historial:
```sql
create table pedidos (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users not null default auth.uid(),
  numero     text not null,
  cliente    text not null,
  servicio   text not null,
  mesa       int,
  alergias   text,
  items      jsonb not null,
  subtotal   numeric not null,
  cargo      numeric not null,
  total      numeric not null,
  creado_en  timestamptz default now()
);
 
alter table pedidos enable row level security;
 
create policy "cada quien ve sus pedidos"
  on pedidos for select using (auth.uid() = user_id);
 
create policy "cada quien crea sus pedidos"
  on pedidos for insert with check (auth.uid() = user_id);
```
 
> Las políticas (Row Level Security) hacen que cada usuario vea y cree solo sus
> propios pedidos. La **anon key** de Supabase está diseñada para usarse del lado
> del cliente; la seguridad de los datos la dan estas políticas.
 
## Autor
 
<!-- Completá con tu nombre -->
Desarrollado por **Daniel Alejandro Munoz Toledo** como proyecto final del curso Coderhouse.