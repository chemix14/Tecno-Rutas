Ran list directory contents
Ran list templates and static
Ran list static subdirectories
Analyzed app.py:L1-120
Analyzed app.py:L121-260
Analyzed app.py:L261-400
Analyzed app.py:L401-566
Analyzed baseFinal.sql:L1-100
Ran find tables in baseFinal.sql
Ran inspect TipoTransporte data
Ran inspect templates/index.html
Ran inspect UI elements in index.html
Ran inspect templates/ruta_detalle.html
Analyzed ruta_detalle.html:L60-150
Analyzed ruta_detalle.html:L250-350
Analyzed agregar.html:L1-80
Analyzed script.js:L1-100
Analyzed script.js:L100-250
Analyzed script.js:L251-400

# 🚌 Tecno-Rutas — Sistema Inteligente de Información y Gestión de Transporte Urbano

<div align="center">
  <img src="static/images/logo.png" alt="Tecno-Rutas Logo" width="170"/>
  <p><strong>Visualización interactiva, trazado geoespacial, consulta de paradas y administración de rutas de transporte público en Teziutlán.</strong></p>

  [![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20Flask-000000.svg?logo=flask)](https://flask.palletsprojects.com/)
  [![Language](https://img.shields.io/badge/Language-Python%203-3776AB.svg?logo=python&logoColor=white)](https://www.python.org/)
  [![Database](https://img.shields.io/badge/Database-MySQL%20%7C%20MariaDB-4479A1.svg?logo=mysql&logoColor=white)](https://www.mysql.com/)
  [![Mapping](https://img.shields.io/badge/Maps-Leaflet%20%7C%20Google%20Maps-199900.svg?logo=leaflet&logoColor=white)](https://leafletjs.com/)
  [![Frontend](https://img.shields.io/badge/UI-HTML5%20%7C%20CSS3%20%7C%20JS-E34F26.svg?logo=javascript&logoColor=white)](https://developer.mozilla.org/)
  [![License](https://img.shields.io/badge/License-MIT-lightgrey.svg)](LICENSE)
</div>

---

## 📌 Descripción del Proyecto

**Tecno-Rutas** es una solución web integral diseñada para la digitalización, consulta ciudadana y administración del sistema de transporte público colectivo en el municipio de **Teziutlán, Puebla**. 

La plataforma resuelve la falta de información centralizada sobre el transporte urbano permitiendo a los usuarios visualizar de manera intuitiva y en tiempo real el recorrido exacto de las unidades (trayectos de ida y de vuelta), la ubicación de bases y paradas intermedias, tarifas segmentadas (general, estudiantes e INAPAM), frecuencias horarias y vistas de entorno a nivel de calle con **Google Street View**.

Asimismo, incorpora un **módulo administrativo avanzado** para que los gestores de transporte puedan digitalizar y actualizar trazados fácilmente mediante la carga de archivos geoespaciales **KML** (Google Earth), automatizando la extracción de coordenadas GPS y el cálculo de paradas sin necesidad de manipulación directa de bases de datos.

---

## ✨ Características Principales

- 🗺️ **Mapeo Interactivo Multicapa**: Integración con **Leaflet** y conmutador dinámico de estilos de mapa base:
  - Capa estándar de **Google Maps**.
  - Capa comunitaria de **OpenStreetMap**.
  - Capa de alto contraste oscuro **CartoDB Dark Matter** para navegación nocturna.
- 🔄 **Trayectos Bidireccionales (Ida y Regreso)**:
  - Trazado de trayecto de **Ida** con polilíneas sólidas y flechas de orientación direccional (`leaflet-polylinedecorator`).
  - Trazado de trayecto de **Regreso** con polilíneas segmentadas.
  - Distinción visual entre terminales/bases de salida y paradas intermedias.
- 👁️ **Inspección de Paradas y Street View 360°**: Panel lateral flotante que sincroniza la parada seleccionada con **Google Street View Panorama**, permitiendo reconocer visualmente el entorno urbano del punto de abordaje.
- ⭐ **Gestión de Favoritos Personalizados**: Los usuarios registrados pueden guardar sus rutas frecuentes para consultarlas rápidamente desde una pestaña dedicada con persistencia en base de datos.
- 🔍 **Búsqueda Instantánea y Filtros por Tipo de Unidad**:
  - Filtro dinámico en tiempo real por nombre de ruta.
  - Pestañas categorizadas por línea de transporte: *U Verdes*, *Ruta 1*, *Ruta 2*, *Ruta 3* y *Favoritas*.
- 📍 **Geolocalización del Pasajero ("Encuéntrame")**: Detección de la ubicación en tiempo real mediante la Geolocation API del navegador con marcador pulsante y ajuste automático del mapa.
- 🌓 **Modo Oscuro / Modo Claro**: Soporte completo para alternancia de temas con persistencia en `localStorage`.
- 📋 **Ficha Informativa Detallada de Ruta**:
  - Tabla de tarifas: Pasaje general, tarifa preferencial para estudiantes y descuento para adultos mayores.
  - Frecuencia estimada de paso de unidades (minutos).
  - Horarios de servicio e imagen representativa del vehículo asignado.
  - Listado secuencial de paradas con salto directo e interactivo al mapa.
- 📂 **Panel de Control Administrativo (Carga KML)**:
  - Creación de rutas nuevas importando ficheros geoespaciales `.kml`.
  - Carga independiente de trayectos de ida y regreso.
  - Modificación de metadatos (nombre, tipo de transporte, color identificativo).
  - Reemplazo y eliminación en cascada de rutas y paradas desasociadas.
- 🔐 **Sistema de Usuarios y Control de Acceso (RBAC)**: Autenticación segura mediante sesiones Flask y contraseñas protegidas con algoritmos de hashing seguro (Werkzeug).

---

## 🛠️ Stack Tecnológico

### Backend & Procesamiento Geoespacial
- **Framework**: Python 3 con **Flask**
- **Gestión de Sesiones**: Flask Sessions con claves criptográficas
- **Seguridad**: `werkzeug.security` (`generate_password_hash`, `check_password_hash`)
- **Parser Geoespacial**: `xml.etree.ElementTree` con soporte para namespaces KML de OpenGIS (`kml:Placemark`, `kml:coordinates`)
- **Conector de Base de Datos**: `mysql-connector-python` con manejo transaccional (`commit`, `rollback`)

### Base de Datos Relacional
- **RDBMS**: **MySQL / MariaDB**
- **Modelo Relacional**:
  - `Usuarios`: Gestión de cuentas y privilegios de administrador (`es_admin`).
  - `TipoTransporte`: Catálogo de tipos de unidades, esquemas tarifarios, frecuencias y horarios.
  - `NombreRuta`: Definición de la ruta, color distintivo y clave foránea de transporte.
  - `Puntos`: Coordenadas geográficas (`latitud`, `longitud`), nombre de parada e indicador de base.
  - `Rutas`: Tabla de unión para la ordenación secuencial de puntos por sentido (`ida` / `regreso`).
  - `Favoritos`: Asociación única N:M entre usuarios y sus rutas preferidas.

### Frontend & Experiencia de Usuario
- **Estructura & Estilos**: HTML5 semántico, CSS3 moderno con variables dinámicas (`CSS Custom Properties`), Flexbox, CSS Grid y animaciones de pulsos (`@keyframes`).
- **Lógica de Cliente**: JavaScript moderno (ES6+, `fetch` API, manipulación del DOM asíncrona).
- **Librerías de Mapas**:
  - [Leaflet.js](https://leafletjs.com/) (v1.9.4)
  - [Leaflet PolylineDecorator](https://github.com/bbecquet/Leaflet.PolylineDecorator)
  - [Google Maps JavaScript API](https://developers.google.com/maps/documentation/javascript) (Street View Panorama)
  - Capas de CartoDB y OpenStreetMap

---

## 📂 Estructura del Repositorio

```text
Tecno-Rutas-main/
├── app.py                     # Controlador principal Flask, endpoints API y lógica KML
├── baseFinal.sql              # Volcado SQL con el esquema de base de datos y datos precargados
├── templates/                 # Plantillas HTML renderizadas con Jinja2
│   ├── index.html             # Vista principal: mapa interactivo, buscador y panel de paradas
│   ├── ruta_detalle.html      # Vista detallada: costos, frecuencias, lista de paradas y Street View
│   ├── agregar.html           # Panel de administración para alta, edición y carga KML
│   ├── login.html             # Interfaz de inicio de sesión de usuarios
│   └── register.html          # Interfaz de registro de nuevas cuentas
├── static/                    # Recursos estáticos servidos por el servidor
│   ├── css/
│   │   ├── style.css          # Estilos globales, barra lateral, tarjetas y temas claro/oscuro
│   │   └── style_form.css     # Estilos de formularios administrativos y autenticación
│   ├── js/
│   │   └── script.js          # Lógica del cliente, renderizado Leaflet, filtros y favoritos
│   └── images/                # Identidad gráfica y fotografía de unidades
│       ├── logo.png           # Logotipo oficial de Tecno-Rutas
│       ├── logo1.png          # Variante de logotipo
│       ├── u_verdes.jpg       # Vehículo representativo: U Verdes
│       ├── ruta_1.jpg         # Vehículo representativo: Ruta 1
│       ├── ruta_2.jpg         # Vehículo representativo: Ruta 2
│       └── ruta_3.jpg         # Vehículo representativo: Ruta 3
└── uploads/                   # Directorio temporal para almacenamiento y análisis de archivos KML
```

---

## 🚀 Puesta en Marcha

### 1. Prerrequisitos
Asegúrate de contar con el siguiente software instalado en tu entorno de desarrollo:
- **Python** (versión 3.8 o superior)
- **MySQL Server** o **MariaDB**
- Gestor de paquetes **pip**

### 2. Clonación o Descarga del Proyecto
```bash
git clone https://github.com/TU_USUARIO/Tecno-Rutas.git
cd Tecno-Rutas
```

### 3. Configurar el Entorno Virtual e Instalar Dependencias
Se recomienda utilizar un entorno virtual de Python:
```bash
python3 -m venv venv
source venv/bin/activate  # En Linux / macOS
# venv\Scripts\activate   # En Windows

pip install Flask mysql-connector-python werkzeug
```

### 4. Configurar la Base de Datos MySQL
1. Inicia sesión en el cliente de MySQL y crea la base de datos:
   ```sql
   CREATE DATABASE rutas_transporte CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
   ```
2. Importa el archivo con el esquema y datos iniciales:
   ```bash
   mysql -u root -p rutas_transporte < baseFinal.sql
   ```
3. Verifica y ajusta tus credenciales de base de datos en [app.py](file:///home/jose/Descargas/Tecno-Rutas-main/app.py):
   ```python
   db_config = {
       'host': 'localhost',
       'user': 'root',
       'password': 'TU_PASSWORD',
       'database': 'rutas_transporte'
   }
   ```

### 5. Configurar la API Key de Google Maps (Street View)
Para habilitar la visualización panorámica 360°, sustituye el marcador de clave en [templates/ruta_detalle.html](file:///home/jose/Descargas/Tecno-Rutas-main/templates/ruta_detalle.html#L310) y [templates/index.html](file:///home/jose/Descargas/Tecno-Rutas-main/templates/index.html) por tu clave válida de Google Cloud:
```html
<script src="https://maps.googleapis.com/maps/api/js?key=TU_GOOGLE_MAPS_API_KEY&callback=initMap" async defer></script>
```

### 6. Ejecutar la Aplicación
Inicia el servidor local de desarrollo:
```bash
python app.py
```
Abre tu navegador web e ingresa a:
```text
http://127.0.0.1:5000/
```

---

## 👥 Roles de Usuario

| Rol | Capacidades |
| :--- | :--- |
| **Público / Visitante** | Búsqueda de rutas, visualización de paradas en el mapa, Street View, consulta de costos y frecuencias. |
| **Usuario Registrado** | Todas las de visitante + marcado y persistencia de rutas en lista de **Favoritos**. |
| **Administrador** | Acceso al panel `/agregar`: carga masiva de archivos `.kml` para rutas nuevas, edición de metadatos y eliminación de rutas. |

---

## 📄 Licencia

Este proyecto se distribuye bajo la licencia **MIT**. Consulta el archivo `LICENSE` para más información.
