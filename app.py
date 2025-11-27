import os
import mysql.connector
import xml.etree.ElementTree as ET
from flask import Flask, render_template, request, flash, redirect, url_for, jsonify, session
from werkzeug.utils import secure_filename
from werkzeug.security import generate_password_hash, check_password_hash
import json

# --- Configuración (sin cambios) ---
app = Flask(__name__)
app.config['SECRET_KEY'] = 'tu-clave-secreta-muy-dificil-de-adivinar'
app.config['UPLOAD_FOLDER'] = 'uploads'
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '1234567',
    'database': 'rutas_transporte'
}
COLOR_MAP = {
    'u verdes': '#2E8B57', 'ruta 1': '#0000CD',
    'ruta 2': '#FF0000', 'ruta 3': '#006400'
}
DEFAULT_COLOR = '#808080'
VEHICULO_IMAGEN_MAP = {
    'U Verdes': 'u_verdes.jpg', 'Ruta 1': 'ruta_1.jpg',
    'Ruta 2': 'ruta_2.jpg', 'Ruta 3': 'ruta_3.jpg'
}
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

def procesar_kml(filepath, nombre_ruta_id, sentido):
    try:
        namespaces = {'kml': 'http://www.opengis.net/kml/2.2', 'gx': 'http://www.google.com/kml/ext/2.2'}
        tree = ET.parse(filepath)
        root = tree.getroot()
        
        puntos_a_procesar = []
        for placemark in root.findall('.//kml:Placemark', namespaces):
            nombre_element = placemark.find('kml:name', namespaces)
            coords_element = placemark.find('.//kml:coordinates', namespaces)
            if nombre_element is not None and nombre_element.text is not None and \
               coords_element is not None and coords_element.text is not None:
                puntos_a_procesar.append({
                    'nombre': nombre_element.text.strip(),
                    'coords': coords_element.text.strip()
                })

        if not puntos_a_procesar:
            return False, "No se encontraron puntos válidos en el archivo KML."

        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor() 
        
        total_puntos = len(puntos_a_procesar)
        for i, punto_info in enumerate(puntos_a_procesar):
            nombre_parada = punto_info['nombre']
            longitud_str, latitud_str, *_ = punto_info['coords'].split(',')
            
            es_base = 1 if (i == 0 or i == total_puntos - 1) else 0

            cursor.execute(
                "INSERT INTO Puntos (nombre, latitud, longitud, es_base) VALUES (%s, %s, %s, %s)",
                (nombre_parada, float(latitud_str), float(longitud_str), es_base)
            )
            id_del_punto = cursor.lastrowid
            
            orden_parada = i + 1
            cursor.execute(
                "INSERT INTO Rutas (nombre_ruta_id, punto_id, orden, sentido) VALUES (%s, %s, %s, %s)",
                (nombre_ruta_id, id_del_punto, orden_parada, sentido)
            )

        conn.commit()
        cursor.close()
        conn.close()

        return True, f"Se procesaron {total_puntos} puntos."

    except Exception as e:
        if 'conn' in locals() and conn.is_connected():
            conn.rollback()
        return False, f"Error inesperado al procesar el archivo: {e}"

def reemplazar_trayecto(ruta_id, sentido, filepath):
    conn = None
    try:
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT punto_id FROM Rutas WHERE nombre_ruta_id = %s AND sentido = %s", (ruta_id, sentido))
        puntos_viejos_ids = [row['punto_id'] for row in cursor.fetchall()]

        if puntos_viejos_ids:
            cursor.execute("DELETE FROM Rutas WHERE nombre_ruta_id = %s AND sentido = %s", (ruta_id, sentido))

            placeholders = ','.join(['%s'] * len(puntos_viejos_ids))
            cursor.execute(f"""
                DELETE p FROM Puntos p
                LEFT JOIN Rutas r ON p.id = r.punto_id
                WHERE p.id IN ({placeholders}) AND r.id IS NULL
            """, tuple(puntos_viejos_ids))
        
        conn.commit()
        
        success, message = procesar_kml(filepath, ruta_id, sentido)
        return success, message

    except mysql.connector.Error as err:
        if conn: conn.rollback()
        return False, f"Error de base de datos: {err}"
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        correo = request.form['correo_electronico']
        contrasena = request.form['contrasena']
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)
        
        cursor.execute("SELECT * FROM Usuarios WHERE correo_electronico = %s", (correo,))
        usuario = cursor.fetchone()
        cursor.close()
        conn.close()

        if usuario and check_password_hash(usuario['contrasena_hash'], contrasena):
            session['usuario_id'] = usuario['id']
            session['correo_electronico'] = usuario['correo_electronico']
            session['is_admin'] = usuario['es_admin'] == 1
            return redirect(url_for('index'))
        else:
            flash('Correo o contraseña incorrectos.', 'error')
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        correo = request.form['correo_electronico']
        contrasena = request.form['contrasena']
        hash_contrasena = generate_password_hash(contrasena)
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor()
        try:
            cursor.execute("INSERT INTO Usuarios (correo_electronico, contrasena_hash) VALUES (%s, %s)", (correo, hash_contrasena))
            conn.commit()
            flash('¡Cuenta creada con éxito! Ahora puedes iniciar sesión.', 'success')
            return redirect(url_for('login'))
        except mysql.connector.IntegrityError:
            flash('Ese correo electrónico ya está registrado.', 'error')
        finally:
            cursor.close()
            conn.close()
    return render_template('register.html')

@app.route('/logout')
def logout():
    session.pop('usuario_id', None)
    session.pop('correo_electronico', None)
    session.pop('is_admin', None)
    return redirect(url_for('index'))

# --- FUNCIÓN DE RUTA_DETALLE RESTAURADA ---
@app.route('/ruta/<int:ruta_id>')
def ruta_detalle(ruta_id):
    conn = None
    try:
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT 
                nr.id, nr.nombre, nr.color, 
                tt.nombre as tipo_transporte_nombre,
                tt.precio_minimo, tt.precio_maximo,
                tt.frecuencia_aproximada_minutos,
                tt.precio_estudiante_minimo, tt.precio_estudiante_maximo,
                tt.precio_adulto_mayor
            FROM NombreRuta nr
            JOIN TipoTransporte tt ON nr.tipo_transporte_id = tt.id
            WHERE nr.id = %s
        """, (ruta_id,))
        ruta = cursor.fetchone()

        if not ruta:
            flash("La ruta solicitada no existe.", "error")
            return redirect(url_for('index'))
        
        ruta['imagen_vehiculo'] = VEHICULO_IMAGEN_MAP.get(ruta['tipo_transporte_nombre'], 'u_verdes.jpg')

        cursor.execute("""
            SELECT p.nombre, p.latitud, p.longitud, p.es_base, r.sentido
            FROM Rutas r
            JOIN Puntos p ON r.punto_id = p.id
            WHERE r.nombre_ruta_id = %s
            ORDER BY r.sentido, r.orden ASC
        """, (ruta_id,))
        paradas = cursor.fetchall()
        
        paradas_por_sentido = {'ida': [], 'regreso': []}
        for p in paradas:
            parada_data = {
                'lat': float(p['latitud']), 
                'lng': float(p['longitud']), 
                'nombre': p['nombre'], 
                'es_base': bool(p['es_base'])
            }
            if p['sentido'] in paradas_por_sentido:
                paradas_por_sentido[p['sentido']].append(parada_data)

        paradas_json = json.dumps(paradas_por_sentido)

        return render_template('ruta_detalle.html', ruta=ruta, paradas=paradas, paradas_json=paradas_json)

    except mysql.connector.Error as err:
        flash(f"Error de base de datos: {err}", "error")
        return redirect(url_for('index'))
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/agregar', methods=['GET', 'POST'])
def agregar():
    if not session.get('is_admin'):
        flash('No tienes permiso para acceder a esta página.', 'error')
        return redirect(url_for('index'))

    if request.method == 'POST':
        action_type = request.form.get('action_type')
        if action_type in ['crear_nueva', 'agregar_regreso']:
            return procesar_subida()
        elif action_type == 'modificar_ruta':
            return procesar_modificacion()
        else:
            flash("Acción no reconocida.", "error")
            return redirect(url_for('agregar'))

    conn = mysql.connector.connect(**db_config)
    cursor = conn.cursor(dictionary=True) 
    cursor.execute("SELECT id, nombre FROM TipoTransporte ORDER BY nombre")
    tipos_transporte = cursor.fetchall()
    cursor.execute("SELECT id, nombre FROM NombreRuta ORDER BY nombre")
    rutas_existentes = cursor.fetchall()
    cursor.close()
    conn.close()
    
    return render_template('agregar.html', tipos_transporte=tipos_transporte, rutas_existentes=rutas_existentes)

def procesar_subida():
    if 'kml_file' not in request.files or request.files['kml_file'].filename == '':
        flash('Error: Debes seleccionar un archivo .kml.', 'error')
        return redirect(url_for('agregar'))
    
    file = request.files['kml_file']
    if not file.filename.endswith('.kml'):
        flash('Error: El archivo debe tener la extensión .kml', 'error')
        return redirect(url_for('agregar'))
        
    action_type = request.form.get('action_type')
    conn = None

    try:
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)

        if action_type == 'crear_nueva':
            nombre_ruta_nuevo = request.form.get('nombre_ruta_nuevo')
            tipo_transporte_id = request.form.get('tipo_transporte_id')
            
            if not all([nombre_ruta_nuevo, tipo_transporte_id]):
                flash('Error: Debes completar todos los campos para crear una nueva ruta.', 'error')
                return redirect(url_for('agregar'))

            cursor.execute("SELECT nombre FROM TipoTransporte WHERE id = %s", (tipo_transporte_id,))
            tipo_transporte_record = cursor.fetchone()
            
            color_ruta = DEFAULT_COLOR
            if tipo_transporte_record:
                tipo_nombre = tipo_transporte_record['nombre'].lower()
                color_ruta = COLOR_MAP.get(tipo_nombre, DEFAULT_COLOR)

            cursor.execute(
                "INSERT INTO NombreRuta (nombre, tipo_transporte_id, color) VALUES (%s, %s, %s)",
                (nombre_ruta_nuevo, tipo_transporte_id, color_ruta)
            )
            nuevo_nombre_ruta_id = cursor.lastrowid
            conn.commit()

            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            
            success, message = procesar_kml(filepath, nuevo_nombre_ruta_id, 'ida')
            
            if success:
                flash(f"Ruta de IDA '{nombre_ruta_nuevo}' creada con éxito. {message}", 'success')
            else:
                flash(f"Error al crear la ruta '{nombre_ruta_nuevo}': {message}", 'error')
            os.remove(filepath)

        elif action_type == 'agregar_regreso':
            nombre_ruta_id = request.form.get('nombre_ruta_existente_id')
            if not nombre_ruta_id:
                flash('Error: Debes seleccionar una ruta existente.', 'error')
                return redirect(url_for('agregar'))
            cursor.execute("SELECT COUNT(*) as count FROM Rutas WHERE nombre_ruta_id = %s AND sentido = 'regreso'", (nombre_ruta_id,))
            if cursor.fetchone()['count'] > 0:
                flash("Error: La ruta seleccionada ya tiene un trayecto de regreso.", 'error')
                return redirect(url_for('agregar'))
            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            success, message = procesar_kml(filepath, nombre_ruta_id, 'regreso')
            if success:
                flash(f"Trayecto de REGRESO agregado con éxito. {message}", 'success')
            else:
                flash(f"Error al agregar el trayecto de regreso: {message}", 'error')
            os.remove(filepath)
    
    except mysql.connector.Error as err:
        flash(f"Error de base de datos: {err}", 'error')
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()
    return redirect(url_for('agregar'))

def procesar_modificacion():
    ruta_id = request.form.get('ruta_a_modificar_id')
    nombre_modificado = request.form.get('nombre_ruta_modificado')
    tipo_id_modificado = request.form.get('tipo_transporte_id_modificado')

    if not ruta_id or not nombre_modificado or not tipo_id_modificado:
        flash('Error: Faltan datos para modificar la ruta.', 'error')
        return redirect(url_for('agregar'))

    try:
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT nombre FROM TipoTransporte WHERE id = %s", (tipo_id_modificado,))
        tipo_transporte_record = cursor.fetchone()
        color_ruta = COLOR_MAP.get(tipo_transporte_record['nombre'].lower(), DEFAULT_COLOR)
        
        cursor.execute(
            "UPDATE NombreRuta SET nombre = %s, tipo_transporte_id = %s, color = %s WHERE id = %s",
            (nombre_modificado, tipo_id_modificado, color_ruta, ruta_id)
        )
        conn.commit()
        flash('Datos de la ruta actualizados correctamente.', 'success')

        if 'kml_file_ida_modificar' in request.files and request.files['kml_file_ida_modificar'].filename != '':
            file_ida = request.files['kml_file_ida_modificar']
            if file_ida.filename.endswith('.kml'):
                filename = f"ida_{ruta_id}_{secure_filename(file_ida.filename)}"
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file_ida.save(filepath)
                
                success, message = reemplazar_trayecto(ruta_id, 'ida', filepath)
                if success:
                    flash(f"Trayecto de IDA reemplazado. {message}", 'success')
                else:
                    flash(f"Error al reemplazar trayecto de IDA: {message}", 'error')
                os.remove(filepath)
        
        if 'kml_file_regreso_modificar' in request.files and request.files['kml_file_regreso_modificar'].filename != '':
            file_regreso = request.files['kml_file_regreso_modificar']
            if file_regreso.filename.endswith('.kml'):
                filename = f"regreso_{ruta_id}_{secure_filename(file_regreso.filename)}"
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file_regreso.save(filepath)

                success, message = reemplazar_trayecto(ruta_id, 'regreso', filepath)
                if success:
                    flash(f"Trayecto de REGRESO reemplazado. {message}", 'success')
                else:
                    flash(f"Error al reemplazar trayecto de REGRESO: {message}", 'error')
                os.remove(filepath)
        
        return redirect(url_for('agregar'))

    except mysql.connector.Error as err:
        flash(f"Error de base de datos al modificar: {err}", 'error')
        return redirect(url_for('agregar'))
    finally:
        if 'conn' in locals() and conn.is_connected():
            cursor.close()
            conn.close()

@app.route('/eliminar', methods=['POST'])
def eliminar_ruta():
    nombre_ruta_id = request.form.get('ruta_a_eliminar_id')
    if not nombre_ruta_id:
        flash('Error: No se seleccionó ninguna ruta para eliminar.', 'error')
        return redirect(url_for('agregar'))
    conn = None
    try:
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT nombre FROM NombreRuta WHERE id = %s", (nombre_ruta_id,))
        ruta_record = cursor.fetchone()
        if not ruta_record:
            flash("Error: La ruta que intentas eliminar no existe.", "error")
            return redirect(url_for('agregar'))
        nombre_de_ruta_eliminada = ruta_record['nombre']
        
        cursor.execute("""
            DELETE p FROM Puntos p
            LEFT JOIN Rutas r ON p.id = r.punto_id AND r.nombre_ruta_id != %s
            WHERE p.id IN (SELECT punto_id FROM Rutas WHERE nombre_ruta_id = %s) AND r.id IS NULL
        """, (nombre_ruta_id, nombre_ruta_id))

        cursor.execute("DELETE FROM NombreRuta WHERE id = %s", (nombre_ruta_id,))
        conn.commit()
        flash(f"La ruta '{nombre_de_ruta_eliminada}' y sus puntos asociados han sido eliminados.", 'success')
    except mysql.connector.Error as err:
        if conn: conn.rollback()
        flash(f"Error de base de datos al eliminar: {err}", 'error')
    finally:
        if conn and conn.is_connected():
            cursor.close()
            conn.close()
    return redirect(url_for('agregar'))


@app.route('/api/rutas')
def api_rutas():
    conn = mysql.connector.connect(**db_config)
    cursor = conn.cursor(dictionary=True)
    
    usuario_id = session.get('usuario_id')

    query = """
        SELECT
            nr.id, nr.nombre, nr.color,
            tt.nombre as tipo_transporte_nombre,
            tt.precio_minimo,
            tt.precio_maximo,
            tt.frecuencia_aproximada_minutos
            {}
        FROM NombreRuta nr
        JOIN TipoTransporte tt ON nr.tipo_transporte_id = tt.id
        {}
    """.format(
        ", (f.id IS NOT NULL) as es_favorito" if usuario_id else "",
        "LEFT JOIN Favoritos f ON nr.id = f.ruta_id AND f.usuario_id = {}".format(usuario_id) if usuario_id else ""
    )
    
    cursor.execute(query)
    rutas = cursor.fetchall()

    for ruta in rutas:
        if 'es_favorito' not in ruta:
            ruta['es_favorito'] = False

    rutas_con_puntos = []
    for ruta in rutas:
        cursor.execute("""
            SELECT p.nombre, p.latitud, p.longitud, p.es_base, r.sentido, r.orden
            FROM Rutas r
            JOIN Puntos p ON r.punto_id = p.id
            WHERE r.nombre_ruta_id = %s
            ORDER BY r.sentido, r.orden ASC
        """, (ruta['id'],))
        puntos = cursor.fetchall()
        
        trayectos = {'ida': [], 'regreso': []}
        for punto in puntos:
            trayectos[punto['sentido']].append({
                'nombre': punto['nombre'], 'lat': float(punto['latitud']),
                'lng': float(punto['longitud']), 'es_base': bool(punto['es_base'])
            })
            
        rutas_con_puntos.append({
            'id': ruta['id'],
            'nombre': ruta['nombre'],
            'color': ruta['color'],
            'tipo_transporte_nombre': ruta['tipo_transporte_nombre'],
            'precio_minimo': float(ruta['precio_minimo']),
            'precio_maximo': float(ruta['precio_maximo']),
            'frecuencia': ruta['frecuencia_aproximada_minutos'],
            'trayectos': trayectos,
            'es_favorito': bool(ruta.get('es_favorito', False))
        })
        
    cursor.close()
    conn.close()
    return jsonify(rutas_con_puntos)


@app.route('/api/toggle_favorito', methods=['POST'])
def toggle_favorito():
    if 'usuario_id' not in session:
        return jsonify({'status': 'error', 'message': 'No has iniciado sesión'}), 401
    
    data = request.json
    ruta_id = data.get('ruta_id')
    if not ruta_id:
        return jsonify({'status': 'error', 'message': 'Falta el ID de la ruta'}), 400

    usuario_id = session['usuario_id']
    conn = mysql.connector.connect(**db_config)
    cursor = conn.cursor()

    try:
        cursor.execute("SELECT id FROM Favoritos WHERE usuario_id = %s AND ruta_id = %s", (usuario_id, ruta_id))
        favorito = cursor.fetchone()

        if favorito:
            cursor.execute("DELETE FROM Favoritos WHERE id = %s", (favorito[0],))
            es_favorito = False
            message = 'Ruta eliminada de favoritos.'
        else:
            cursor.execute("INSERT INTO Favoritos (usuario_id, ruta_id) VALUES (%s, %s)", (usuario_id, ruta_id))
            es_favorito = True
            message = 'Ruta añadida a favoritos.'
        
        conn.commit()
        return jsonify({'status': 'success', 'message': message, 'es_favorito': es_favorito})

    except Exception as e:
        conn.rollback()
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/tipos_transporte')
def api_tipos_transporte():
    conn = mysql.connector.connect(**db_config)
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT nombre FROM TipoTransporte ORDER BY id")
    tipos = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(tipos)

@app.route('/api/ruta/<int:ruta_id>')
def api_ruta_detalle(ruta_id):
    if not session.get('is_admin'):
        return jsonify({'error': 'No autorizado'}), 403
    try:
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT nombre, tipo_transporte_id FROM NombreRuta WHERE id = %s", (ruta_id,))
        ruta = cursor.fetchone()
        if ruta:
            return jsonify(ruta)
        else:
            return jsonify({'error': 'Ruta no encontrada'}), 404
    except mysql.connector.Error as err:
        return jsonify({'error': str(err)}), 500
    finally:
        if 'conn' in locals() and conn.is_connected():
            cursor.close()
            conn.close()


if __name__ == '__main__':
    app.run(debug=True)