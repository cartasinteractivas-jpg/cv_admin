
      /* Esta versión no guarda tokens de Supabase ni OpenRouter en GitHub. */
      const EDGE_FUNCTION_URL =
        "https://rrubzwdrsuyjntoejmew.supabase.co/functions/v1/webpocket-api";
      const VIDEO_BY_DEMO = [
        "video_cvoficina.mp4",
        "video_cvlimpieza.mp4",
        "video_cvdoctor.mp4",
        "video_cvcontruccion.mp4",
        "video_negocio1.mp4",
        "video_negocio2.mp4",
        "video_negocio3.mp4",
        "video_negocio4.mp4",
      ];
      const IMAGE_BY_DEMO = [
        "https://cartasinteractivas-jpg.github.io/cv_start/webpocket-picarones.jpg",
        "https://cartasinteractivas-jpg.github.io/cv_start/webpocket-pizza.jpg",
        "https://cartasinteractivas-jpg.github.io/cv_start/webpocket-mecanica.jpg",
        "https://cartasinteractivas-jpg.github.io/cv_start/webpocket-polos.jpg",
      ];
      const DEMO_FOOD = [
        "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1464349095431-e422abea1f99?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=600&q=80",
        "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80",
      ];
      /* Formatos alineados con formatos_webpocket.sql (20 diseños + carritos) */
      const FALLBACK_FORMATS = [
        { id: "a1000001-0000-4000-8000-000000000001", nombre: "Horizonte Profesional", posicion_navegacion: "superior", tipo_menu: "barra_superior", estilo_botones: "redondeados_suaves", estilo_tarjetas: "tarjetas_limpias", color_principal: "#38BDF8", color_secundario: "#818CF8", color_fondo: "#07101E", color_texto: "#F8FAFC", descripcion: "BARRA SUPERIOR · SECCIONES APILADAS" },
        { id: "a1000001-0000-4000-8000-000000000002", nombre: "Neon Pocket", posicion_navegacion: "flotante_derecha", tipo_menu: "menu_flotante", estilo_botones: "neon_glow", estilo_tarjetas: "tarjetas_translucidas", color_principal: "#22D3EE", color_secundario: "#E879F9", color_fondo: "#09090B", color_texto: "#F8FAFC", descripcion: "FLOTANTE DERECHA · GLOW NEÓN" },
        { id: "a1000001-0000-4000-8000-000000000003", nombre: "Tienda Lateral", posicion_navegacion: "lateral_izquierda", tipo_menu: "menu_lateral", estilo_botones: "botones_cuadrados", estilo_tarjetas: "tarjetas_producto", color_principal: "#F97316", color_secundario: "#FBBF24", color_fondo: "#1C1917", color_texto: "#F8FAFC", descripcion: "LATERAL IZQUIERDA · TIENDA" },
        { id: "a1000001-0000-4000-8000-000000000004", nombre: "Tik Pocket", posicion_navegacion: "lateral_derecha", tipo_menu: "menu_pantalla_completa", estilo_botones: "botones_circulares", estilo_tarjetas: "pantalla_completa", color_principal: "#F43F5E", color_secundario: "#2DD4BF", color_fondo: "#000000", color_texto: "#FFFFFF", descripcion: "LATERAL DERECHA · FEED TIK" },
        { id: "a1000001-0000-4000-8000-000000000005", nombre: "Carrusel Horizontal", posicion_navegacion: "inferior", tipo_menu: "menu_carrusel", estilo_botones: "pildora", estilo_tarjetas: "tarjetas_deslizables", color_principal: "#A855F7", color_secundario: "#F472B6", color_fondo: "#171129", color_texto: "#F8FAFC", descripcion: "INFERIOR · CARRUSEL" },
        { id: "a1000001-0000-4000-8000-000000000006", nombre: "Tarjetas Apiladas", posicion_navegacion: "superior", tipo_menu: "menu_tarjetas", estilo_botones: "rectangulares_suaves", estilo_tarjetas: "tarjetas_grandes", color_principal: "#10B981", color_secundario: "#34D399", color_fondo: "#06291E", color_texto: "#ECFDF5", descripcion: "SUPERIOR · TARJETAS APILADAS" },
        { id: "a1000001-0000-4000-8000-000000000007", nombre: "Minimal Blanco", posicion_navegacion: "superior", tipo_menu: "menu_textual", estilo_botones: "texto_subrayado", estilo_tarjetas: "sin_tarjeta", color_principal: "#94A3B8", color_secundario: "#CBD5E1", color_fondo: "#0B1220", color_texto: "#F8FAFC", descripcion: "SUPERIOR · MINIMAL" },
        { id: "a1000001-0000-4000-8000-000000000008", nombre: "Retro Cálido", posicion_navegacion: "inferior_fijo", tipo_menu: "menu_inferior", estilo_botones: "botones_gruesos", estilo_tarjetas: "tarjetas_colores", color_principal: "#EAB308", color_secundario: "#EA580C", color_fondo: "#251705", color_texto: "#FFFBEB", descripcion: "INFERIOR FIJO · RETRO CÁLIDO" },
        { id: "a1000001-0000-4000-8000-000000000009", nombre: "Lima Urbana", posicion_navegacion: "flotante_izquierda", tipo_menu: "menu_hamburguesa", estilo_botones: "botones_cuadrados", estilo_tarjetas: "tarjetas_bloque", color_principal: "#0EA5E9", color_secundario: "#6366F1", color_fondo: "#07101E", color_texto: "#F0F9FF", descripcion: "FLOTANTE IZQUIERDA · LIMA URBANA" },
        { id: "a1000001-0000-4000-8000-000000000010", nombre: "Salud Serena", posicion_navegacion: "superior", tipo_menu: "menu_iconos", estilo_botones: "circulares_suaves", estilo_tarjetas: "tarjetas_serenas", color_principal: "#14B8A6", color_secundario: "#2DD4BF", color_fondo: "#042F2E", color_texto: "#F0FDFA", descripcion: "SUPERIOR · SALUD SERENA" },
        { id: "a1000001-0000-4000-8000-000000000011", nombre: "Glow Magenta", posicion_navegacion: "flotante_derecha", tipo_menu: "menu_mosaico", estilo_botones: "botones_mosaico", estilo_tarjetas: "tarjetas_mosaico", color_principal: "#DB2777", color_secundario: "#C084FC", color_fondo: "#1A0A14", color_texto: "#FDF2F8", descripcion: "FLOTANTE DERECHA · GLOW MAGENTA" },
        { id: "a1000001-0000-4000-8000-000000000012", nombre: "Pocket Ejecutivo", posicion_navegacion: "superior", tipo_menu: "menu_ejecutivo", estilo_botones: "botones_elegantes", estilo_tarjetas: "tarjetas_elegantes", color_principal: "#6366F1", color_secundario: "#A78BFA", color_fondo: "#0F0A1E", color_texto: "#F5F3FF", descripcion: "SUPERIOR · EJECUTIVO" },
        { id: "a1000001-0000-4000-8000-000000000013", nombre: "Carrito Swipe", posicion_navegacion: "inferior", tipo_menu: "menu_carrusel", estilo_botones: "pildora", estilo_tarjetas: "carrito_swipe", color_principal: "#F59E0B", color_secundario: "#EF4444", color_fondo: "#1C1410", color_texto: "#FFF7ED", descripcion: "CARRITO · CARRUSEL PRODUCTOS" },
        { id: "a1000001-0000-4000-8000-000000000014", nombre: "Carrito Grilla", posicion_navegacion: "superior", tipo_menu: "barra_superior", estilo_botones: "redondeados_suaves", estilo_tarjetas: "carrito_grilla", color_principal: "#22C55E", color_secundario: "#86EFAC", color_fondo: "#052E16", color_texto: "#F0FDF4", descripcion: "CARRITO · GRILLA 2 COLUMNAS" },
        { id: "a1000001-0000-4000-8000-000000000015", nombre: "Carrito Lista", posicion_navegacion: "lateral_izquierda", tipo_menu: "menu_lateral", estilo_botones: "botones_cuadrados", estilo_tarjetas: "carrito_lista", color_principal: "#0EA5E9", color_secundario: "#38BDF8", color_fondo: "#0C1A24", color_texto: "#F0F9FF", descripcion: "CARRITO · LISTA COMPACTA" },
        { id: "a1000001-0000-4000-8000-000000000016", nombre: "Carrito Vitrina", posicion_navegacion: "flotante_derecha", tipo_menu: "menu_flotante", estilo_botones: "neon_glow", estilo_tarjetas: "carrito_vitrina", color_principal: "#A855F7", color_secundario: "#F472B6", color_fondo: "#14081F", color_texto: "#FAF5FF", descripcion: "CARRITO · VITRINA SWIPE" },
        { id: "a1000001-0000-4000-8000-000000000017", nombre: "Carrito Market", posicion_navegacion: "inferior_fijo", tipo_menu: "menu_categorias", estilo_botones: "botones_gruesos", estilo_tarjetas: "carrito_market", color_principal: "#E11D48", color_secundario: "#FB7185", color_fondo: "#1A0508", color_texto: "#FFF1F2", descripcion: "CARRITO · MARKET CATEGORÍAS" },
        { id: "a1000001-0000-4000-8000-000000000018", nombre: "Carrito Dark Pro", posicion_navegacion: "superior", tipo_menu: "menu_ejecutivo", estilo_botones: "botones_elegantes", estilo_tarjetas: "carrito_grilla", color_principal: "#FBBF24", color_secundario: "#F59E0B", color_fondo: "#0A0A0A", color_texto: "#FEF3C7", descripcion: "CARRITO · DARK PREMIUM" },
        { id: "a1000001-0000-4000-8000-000000000019", nombre: "Comida Casera", posicion_navegacion: "superior", tipo_menu: "menu_categorias", estilo_botones: "botones_comida", estilo_tarjetas: "tarjetas_comida", color_principal: "#DC2626", color_secundario: "#FCA5A5", color_fondo: "#1C0A0A", color_texto: "#FEF2F2", descripcion: "SUPERIOR · COMIDA / DELIVERY" },
        { id: "a1000001-0000-4000-8000-000000000020", nombre: "Taller Industrial", posicion_navegacion: "lateral_izquierda", tipo_menu: "menu_industrial", estilo_botones: "botones_metalicos", estilo_tarjetas: "tarjetas_tecnicas", color_principal: "#FACC15", color_secundario: "#1D4ED8", color_fondo: "#111827", color_texto: "#F9FAFB", descripcion: "LATERAL · TALLER INDUSTRIAL" },
      ];
      const DEMOS = [
        {
          numero_perfil: 1,
          nombre: "Alejandro Salazar",
          categoria: "Asistente administrativo",
          descripcion:
            "Orden, comunicación clara y soluciones prácticas para oficinas que avanzan.",
          
          tipo_perfil: "CV",
          video: VIDEO_BY_DEMO[0],
          formatIndex: 0,
          formato_id: "a1000001-0000-4000-8000-000000000001",
          color_principal: "#38BDF8",
          color_secundario: "#818CF8",
          experiencia: [
            { cargo: "Asistente administrativo", empresa: "Oficinas Andinas SAC", periodo: "2022 – Actual", detalle: "Gestión de agenda, atención a clientes y control de documentos." },
            { cargo: "Recepcionista", empresa: "Clínica Surco", periodo: "2020 – 2022", detalle: "Recepción de pacientes, citas y archivo digital." },
            { cargo: "Auxiliar de oficina", empresa: "Estudio Contable Lima", periodo: "2018 – 2020", detalle: "Archivo, facturación básica y soporte administrativo." },
            { cargo: "Practicante administrativo", empresa: "Municipalidad de Pueblo Libre", periodo: "2017 – 2018", detalle: "Apoyo en trámite documentario y atención al ciudadano." },
            { cargo: "Asistente de ventas", empresa: "Retail Express", periodo: "2016 – 2017", detalle: "Atención al público y registro de pedidos." },
          ],
          preguntas: [
            ["¿Cuál es tu especialidad?", "Asistencia administrativa, coordinación y organización de procesos."],
            ["¿Qué herramientas manejas?", "Excel, Google Workspace, WhatsApp Business y CRM básicos."],
            ["¿Tienes experiencia con clientes?", "Sí, atención presencial y telefónica con seguimiento de casos."],
            ["¿Manejas agenda y reuniones?", "Sí, programo citas, recordatorios y actas de reunión."],
            ["¿Disponibilidad de horario?", "Tiempo completo y disponibilidad para horarios extendidos según necesidad."],
            ["¿Trabajas bajo presión?", "Sí, priorizo tareas urgentes sin perder el orden del archivo."],
            ["¿Redactas documentos?", "Sí, cartas, informes cortos y correos formales."],
            ["¿Conoces trámites municipales?", "Tengo experiencia básica en mesas de partes y seguimiento de expedientes."],
            ["¿Puedes empezar ya?", "Sí, puedo coordinar inicio inmediato."],
            ["¿Referencias laborales?", "Puedo brindar referencias de mis dos últimos empleos."],
          ],
        },
        {
          numero_perfil: 2,
          chat: true,
          nombre: "Marco Huamán",
          categoria: "Operario de limpieza",
          descripcion:
            "Responsable, puntual y enfocado en espacios seguros y ordenados.",
          
          tipo_perfil: "CV",
          video: VIDEO_BY_DEMO[1],
          formatIndex: 1,
          formato_id: "a1000001-0000-4000-8000-000000000002",
          color_principal: "#22D3EE",
          color_secundario: "#E879F9",
          experiencia: [
            { cargo: "Operario de limpieza", empresa: "CleanPro Lima", periodo: "2021 – Actual", detalle: "Limpieza de oficinas, baños y áreas comunes." },
            { cargo: "Personal de mantenimiento", empresa: "Condominio Los Álamos", periodo: "2019 – 2021", detalle: "Limpieza diaria y apoyo en áreas verdes." },
            { cargo: "Ayudante de limpieza", empresa: "Colegio San Martín", periodo: "2017 – 2019", detalle: "Aulas, patios y servicios higiénicos." },
            { cargo: "Limpieza residencial", empresa: "Independiente", periodo: "2016 – 2017", detalle: "Departamentos y casas por horas." },
            { cargo: "Auxiliar de almacén", empresa: "Distribuidora Norte", periodo: "2015 – 2016", detalle: "Orden de mercadería y limpieza de almacén." },
          ],
          preguntas: [
            ["¿Qué experiencia tienes?", "Limpieza residencial, oficinas y áreas comunes."],
            ["¿Tienes disponibilidad?", "Sí, coordino turnos mañana, tarde o fines de semana."],
            ["¿Usas productos profesionales?", "Sí, conozco desinfectantes y protocolos de seguridad."],
            ["¿Trabajas en altura?", "Puedo limpiar ventanas bajas y zonas accesibles con seguridad."],
            ["¿Tienes implementos propios?", "Cuento con implementos básicos; el resto lo coordino con el cliente."],
            ["¿Atención a condominios?", "Sí, áreas comunes, lobby y estacionamientos."],
            ["¿Horario flexible?", "Sí, según la necesidad del servicio."],
            ["¿Referencias?", "Puedo compartir contactos de condominios y clientes anteriores."],
            ["¿Cobertura en Lima?", "Principalmente SJL, Ate y zonas aledañas."],
            ["¿Cómo cotizas?", "Según metros y frecuencia del servicio."],
          ],
        },
        {
          numero_perfil: 3,
          nombre: "Dr. Mateo Valdivia",
          categoria: "Médico general",
          descripcion:
            "Orientación clara y atención respetuosa enfocada en la prevención.",
          
          tipo_perfil: "CV",
          video: VIDEO_BY_DEMO[2],
          formatIndex: 9,
          formato_id: "a1000001-0000-4000-8000-000000000010",
          color_principal: "#14B8A6",
          color_secundario: "#2DD4BF",
          chat: true,
          experiencia: [
            { cargo: "Médico general", empresa: "Clínica Surco Salud", periodo: "2020 – Actual", detalle: "Consulta ambulatoria y seguimiento preventivo." },
            { cargo: "Médico de turno", empresa: "Centro de Salud Municipal", periodo: "2017 – 2020", detalle: "Atención primaria y triaje." },
            { cargo: "Internado médico", empresa: "Hospital Nacional", periodo: "2016 – 2017", detalle: "Rotaciones en medicina interna y emergencia." },
            { cargo: "Voluntariado salud", empresa: "Campañas comunitarias", periodo: "2015 – 2016", detalle: "Charlas de prevención y controles básicos." },
            { cargo: "Asistente de investigación", empresa: "Universidad", periodo: "2014 – 2015", detalle: "Apoyo en estudios de salud pública." },
          ],
          preguntas: [
            ["¿Qué servicio brinda?", "Orientación general y prevención. No reemplaza consulta presencial."],
            ["¿Atiende emergencias aquí?", "No. Ante urgencias acude a un centro de salud o llama a emergencias."],
            ["¿Habla de prevención?", "Sí: controles, vacunas, hábitos y señales de alarma."],
            ["¿Prescribe medicamentos aquí?", "No. Solo orientación general."],
            ["¿Puedo preguntar por síntomas?", "Sí, de forma general. Si hay gravedad, busca atención presencial."],
            ["¿Horarios de consulta presencial?", "Coordina por el canal de contacto del perfil."],
            ["¿Atiende niños?", "Orientación general; pediatría la define el especialista."],
            ["¿Certificados médicos?", "Se emiten solo en consulta presencial formal."],
            ["¿Telemedicina?", "Este chat es orientación; no es teleconsulta certificada."],
            ["¿Qué hacer con fiebre alta?", "Hidratación y control de temperatura; si persiste o hay alarma, acude a un centro."],
          ],
        },
        {
          numero_perfil: 4,
          nombre: "Carlos Quispe",
          categoria: "Maestro de obra",
          descripcion:
            "Construcción, acabados y remodelaciones con coordinación directa.",
          
          tipo_perfil: "CV",
          video: VIDEO_BY_DEMO[3],
          formatIndex: 8,
          formato_id: "a1000001-0000-4000-8000-000000000009",
          color_principal: "#0EA5E9",
          color_secundario: "#6366F1",
          experiencia: [
            { cargo: "Maestro de obra", empresa: "Constructora del Sur", periodo: "2019 – Actual", detalle: "Supervisión de acabados y cuadrillas." },
            { cargo: "Oficial albañil", empresa: "Remodelaciones Lima", periodo: "2015 – 2019", detalle: "Muros, enchapes y revoques." },
            { cargo: "Ayudante de obra", empresa: "Proyectos VES", periodo: "2012 – 2015", detalle: "Apoyo en estructuras y limpieza de obra." },
            { cargo: "Pintor de obra", empresa: "Independiente", periodo: "2011 – 2012", detalle: "Pintura interior y exterior." },
            { cargo: "Enchapador", empresa: "Acabados Pro", periodo: "2010 – 2011", detalle: "Cerámica y mayólica en baños y cocinas." },
          ],
          preguntas: [
            ["¿Qué trabajos realizas?", "Construcción, acabados, enchapes, pintura y remodelaciones."],
            ["¿Cómo cotizas?", "Visito el proyecto o reviso medidas para una cotización clara."],
            ["¿Trabajas con cuadrilla?", "Sí, armo equipo según el tamaño del trabajo."],
            ["¿Remodelaciones de baño?", "Sí, demolición controlada, enchape e instalaciones básicas."],
            ["¿Pintura profesional?", "Sí, preparación de superficie y acabado final."],
            ["¿Plazos de entrega?", "Se acuerdan al inicio según avance y materiales."],
            ["¿Zonas de cobertura?", "VES, Villa María, San Juan y alrededores."],
            ["¿Garantía?", "Garantía por trabajo de mano de obra según lo pactado."],
            ["¿Materiales incluidos?", "Puedo trabajar con material del cliente o cotizar suministro."],
            ["¿Cuándo puedes empezar?", "Según agenda; frecuentemente en la misma semana."],
          ],
        },
        {
          numero_perfil: 5,
          nombre: "Dulce Antojo Limeño",
          negocio: "Dulce Antojo Limeño",
          categoria: "Picarones peruanos",
          descripcion:
            "Picarones artesanales recién hechos para reuniones y antojos.",
          direccion: "Breña, Lima",
          maps: "https://maps.google.com/?q=Breña,+Lima",
          tipo_perfil: "NEGOCIO",
          video: VIDEO_BY_DEMO[4],
          formatIndex: 12,
          formato_id: "a1000001-0000-4000-8000-000000000013",
          estilo_tarjetas: "carrito_swipe",
          carrito_activo: true,
          chat: true,
          color_principal: "#F59E0B",
          color_secundario: "#EF4444",
          products: [
            { descripcion: "Picarones clásicos", precio: 12, stock: 40, foto: "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Picarones con miel extra", precio: 15, stock: 25, foto: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Miel casera", precio: 9, stock: 30, foto: "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80" },
          ],
          gallery: [
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "https://www.youtube.com/watch?v=3JZ_D3ELwOQ",
            "https://www.youtube.com/watch?v=kXYiU_JCYtU",
            "https://www.youtube.com/watch?v=fJ9rUzIMcZQ",
            "https://www.youtube.com/watch?v=9bZkp7q19f0",
          ],
          preguntas: [
            ["¿Hacen delivery?", "Sí, en Breña y distritos cercanos según horario."],
            ["¿Pedidos para eventos?", "Sí, cajas y combos con anticipación de 24 h."],
            ["¿Son recién hechos?", "Sí, se preparan al momento."],
            ["¿Aceptan Yape?", "Sí, Yape y efectivo."],
            ["¿Horario de atención?", "Martes a domingo, 3 pm – 10 pm."],
            ["¿Tienen opción sin azúcar?", "Consultar disponibilidad del día."],
            ["¿Precio del combo familiar?", "S/ 28.00 aprox., según promoción."],
            ["¿Puedo recojo en tienda?", "Sí, en Breña con pedido previo."],
            ["¿Hacen facturas?", "Boleta y factura a pedido."],
            ["¿Cuánto demora el delivery?", "Entre 30 y 50 minutos según zona."],
          ],
        },
        {
          numero_perfil: 6,
          nombre: "Forno Notte",
          negocio: "Forno Notte",
          categoria: "Pizzería artesanal",
          descripcion:
            "Pizzas de masa artesanal, preparadas al momento y con sabor de barrio.",
          direccion: "Jesús María, Lima",
          maps: "https://maps.google.com/?q=Jesús+María,+Lima",
          tipo_perfil: "NEGOCIO",
          video: VIDEO_BY_DEMO[5],
          formatIndex: 16,
          formato_id: "a1000001-0000-4000-8000-000000000017",
          estilo_tarjetas: "carrito_market",
          carrito_activo: true,
          chat: true,
          color_principal: "#E11D48",
          color_secundario: "#FB7185",
          products: [
            { descripcion: "Pizza margarita", precio: 28, stock: 20, foto: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Pizza pepperoni", precio: 32, stock: 18, foto: "https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Combo familiar", precio: 65, stock: 10, foto: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Gaseosa personal", precio: 5, stock: 50, foto: "https://images.unsplash.com/photo-1629203851122-3726ecdf080e?auto=format&fit=crop&w=600&q=80" },
          ],
          gallery: [
            "https://www.youtube.com/watch?v=0QRO3gKj3qw",
            "https://www.youtube.com/watch?v=1s58rW0_jdc",
            "https://www.youtube.com/watch?v=Zi_XLOBDo_Y",
            "https://www.youtube.com/watch?v=hTWKbfoikeg",
            "https://www.youtube.com/watch?v=fLexgOxsZu0",
          ],
          preguntas: [
            ["¿Masa artesanal?", "Sí, fermentación lenta y horno al momento."],
            ["¿Delivery en Jesús María?", "Sí, y distritos vecinos."],
            ["¿Opciones vegetarianas?", "Sí, vegetariana y margarita."],
            ["¿Tiempo de preparación?", "15 a 25 minutos aproximadamente."],
            ["¿Promociones del día?", "Consulta el combo familiar."],
            ["¿Pago con tarjeta?", "Yape, plin y efectivo."],
            ["¿Mesas en local?", "Sí, espacio limitado; reserva recomendada."],
            ["¿Pizzas medianas y familiares?", "Sí, consulta tamaños al pedir."],
            ["¿Gluten free?", "No disponible por ahora."],
            ["¿Horario?", "Lunes a domingo 12 pm – 11 pm."],
          ],
        },
        {
          numero_perfil: 7,
          carrito_activo: true,
          nombre: "Torque Andino",
          negocio: "Torque Andino",
          categoria: "Taller automotriz",
          descripcion:
            "Mantenimiento automotriz explicado sin complicaciones y con atención directa.",
          direccion: "Ate, Lima",
          maps: "https://maps.google.com/?q=Ate,+Lima",
          tipo_perfil: "NEGOCIO",
          video: VIDEO_BY_DEMO[6],
          formatIndex: 14,
          formato_id: "a1000001-0000-4000-8000-000000000015",
          estilo_tarjetas: "carrito_lista",
          color_principal: "#FACC15",
          color_secundario: "#1D4ED8",
          products: [
            { descripcion: "Cambio de aceite", precio: 80, stock: 30, foto: "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Revisión de frenos", precio: 120, stock: 15, foto: "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Alineamiento", precio: 70, stock: 20, foto: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Diagnóstico general", precio: 50, stock: 25, foto: "https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Cambio de batería", precio: 200, stock: 8, foto: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=600&q=80" },
          ],
          gallery: [
            "https://www.youtube.com/watch?v=5J7qA7vSxjs",
            "https://www.youtube.com/watch?v=0M89zxnZ3c8",
            "https://www.youtube.com/watch?v=2vjPBrBU-TM",
            "https://www.youtube.com/watch?v=e-ORhEE9VVg",
            "https://www.youtube.com/watch?v=YQHsXMglC9A",
          ],
          preguntas: [
            ["¿Atienden todas las marcas?", "Sí, vehículos livianos de la mayoría de marcas."],
            ["¿Cita previa?", "Recomendada para no hacerte esperar."],
            ["¿Garantía en trabajos?", "Sí, según el servicio realizado."],
            ["¿Venden repuestos?", "Trabajamos con repuestos de calidad a pedido."],
            ["¿Diagnóstico computarizado?", "Sí, en motores con electrónica."],
            ["¿Horario del taller?", "Lunes a sábado 8 am – 6 pm."],
            ["¿Estacionamiento?", "Sí, espacio limitado dentro del local."],
            ["¿Facturan?", "Sí, boleta y factura."],
            ["¿Servicio a domicilio?", "Solo grúa coordinada; el trabajo es en taller."],
            ["¿Cuánto demora un cambio de aceite?", "Entre 30 y 45 minutos."],
          ],
        },
        {
          numero_perfil: 8,
          carrito_activo: true,
          chat: true,
          nombre: "Tinta Urbana",
          negocio: "Tinta Urbana",
          categoria: "Polos personalizados",
          descripcion:
            "Diseños personalizados para equipos, emprendimientos y celebraciones.",
          direccion: "Los Olivos, Lima",
          maps: "https://maps.google.com/?q=Los+Olivos,+Lima",
          tipo_perfil: "NEGOCIO",
          video: VIDEO_BY_DEMO[7],
          formatIndex: 13,
          formato_id: "a1000001-0000-4000-8000-000000000014",
          estilo_tarjetas: "carrito_grilla",
          color_principal: "#22C55E",
          color_secundario: "#86EFAC",
          products: [
            { descripcion: "Polo personalizado básico", precio: 35, stock: 50, foto: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Polo full color", precio: 48, stock: 30, foto: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Polo para equipo", precio: 42, stock: 40, foto: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Polo infantil", precio: 28, stock: 25, foto: "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=600&q=80" },
            { descripcion: "Diseño adicional", precio: 15, stock: 100, foto: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=600&q=80" },
          ],
          gallery: [
            "https://www.youtube.com/watch?v=QChut41O2rY",
            "https://www.youtube.com/watch?v=RgKAFK5djSk",
            "https://www.youtube.com/watch?v=OPf0YbXqDm0",
            "https://www.youtube.com/watch?v=hT_nvWreIhg",
            "https://www.youtube.com/watch?v=CevxZvSJLk8",
          ],
          preguntas: [
            ["¿Mínimo de pedido?", "Desde 1 polo; mejor precio desde 6 unidades."],
            ["¿Plazo de entrega?", "3 a 5 días hábiles según diseño."],
            ["¿Puedo enviar mi logo?", "Sí, PNG o vector preferible."],
            ["¿Tallas disponibles?", "S, M, L, XL e infantil."],
            ["¿Colores de tela?", "Negro, blanco, azul, rojo y más a pedido."],
            ["¿Estampado o bordado?", "Estampado DTF y serigrafía según cantidad."],
            ["¿Envíos a provincia?", "Sí, por agencia coordinada."],
            ["¿Diseño incluido?", "Un diseño base; adicionales tienen costo."],
            ["¿Pagos?", "50% adelanto y saldo contra entrega."],
            ["¿Muestras?", "Foto del mockup antes de producir."],
          ],
        },
      ];

/* WebPocket · Tiempo visible de los avisos */
;(() => {
  "use strict";
  function attach(form) {
    const seconds=form.elements.duracion_segundos;
    if (!seconds || seconds.dataset.wpDuration) return;
    const field=seconds.closest(".field");
    const grid=field?.parentElement;
    if (!field || !grid) return;
    seconds.dataset.wpDuration="1";
    seconds.id="wp-notice-duration";
    seconds.min="1";
    seconds.max="300";
    seconds.step="1";
    seconds.required=true;
    seconds.inputMode="numeric";
    const title=field.querySelector("label");
    title.htmlFor=seconds.id;
    title.textContent="Tiempo en pantalla (segundos)";
    grid.style.gridTemplateColumns="minmax(0,1fr)";
    const presets=document.createElement("div");
    presets.style.cssText="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:8px 0 4px";
    const hint=document.createElement("small");
    hint.id="wp-notice-hint";
    hint.style.cssText="display:block;font-size:13px;line-height:1.45;color:#cbd5e1";
    seconds.setAttribute("aria-describedby",hint.id);
    for (const value of [5,10,15,30,60]) {
      const button=document.createElement("button");
      button.type="button";
      button.textContent=value+" s";
      button.value=String(value);
      button.setAttribute("aria-label",value+" segundos");
      button.style.cssText="min-width:0;min-height:40px;border:1px solid #42536a;border-radius:10px;padding:4px 0;font-size:14px;font-weight:700;cursor:pointer";
      button.onclick=()=>{
        seconds.value=button.value;
        seconds.dispatchEvent(new Event("input",{bubbles:true}));
        seconds.dispatchEvent(new Event("change",{bubbles:true}));
      };
      presets.append(button);
    }
    field.append(presets,hint);
    function sync() {
      seconds.disabled=form.elements.tipo.value==="cerrado";
      for (const btn of presets.children) {
        const active=btn.value===seconds.value;
        btn.setAttribute("aria-pressed",String(active));
        btn.style.background=active?"#71dcff":"#101b2b";
        btn.style.color=active?"#051221":"#eaf6ff";
      }
      hint.textContent=seconds.validity.valid
        ? "Puedes escribir de 1 a 300 segundos. Al terminar, el aviso se oculta o pasa al siguiente."
        : "Escribe un número entero de 1 a 300 segundos.";
    }
    seconds.addEventListener("input",sync);
    form.addEventListener("change",sync);
    form.querySelectorAll("[data-notice-section]").forEach(btn=>btn.addEventListener("click",sync));
    const items=form.querySelector("[data-notice-items]");
    if(items){
      new MutationObserver(()=>queueMicrotask(sync)).observe(items,{childList:true});
      // El editor por aviso carga sus propias medidas al seleccionar la fila.
      // En la versión con un solo control común, recupera el valor guardado.
      queueMicrotask(()=>{
        if(!form.isConnected||form.querySelector('select[aria-label="Aviso que se va a colocar"]'))return;
        try {
          const rows=JSON.parse(items.dataset.noticeRecords||"[]");
          const saved=Number(rows[0]?.duracion_segundos);
          if(Number.isInteger(saved)&&saved>=1&&saved<=300)seconds.value=String(saved);
        } catch {}
        sync();
      });
    }
    sync();
  }
  const start=()=>{
    const mount=()=>{
      const form=document.getElementById("workspace-notice-form");
      if (form) attach(form);
    };
    new MutationObserver(mount).observe(document.getElementById("app")||document.body,{childList:true,subtree:true});
    mount();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();

/* WebPocket · Opciones de catálogo */
;(()=>{
  "use strict";

  const marker="@@WP_OPCIONES_1@@";
  const clean=value=>String(value??"").trim().replace(/\s+/g," ");
  const key=value=>clean(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  // La API existente conserva notas_servicio en las fichas de ambos tipos.
  function unpack(value) {
    const text=String(value||"");
    const at=text.lastIndexOf(marker);
    if(at>=0){
      try{
        const data=JSON.parse(text.slice(at+marker.length));
        if(Array.isArray(data.options)&&data.options.every(x=>typeof x==="string")){
          return {note:text.slice(0,at).trimEnd(),ignoreDate:data.ignoreDate===true,multi:data.multi===true,options:data.options.map(clean).filter(Boolean).slice(0,10),encoded:true};
        }
      }catch{}
    }
    return {note:text,multi:false,options:[],encoded:false};
  }
  function node(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  }
  function button(cls,label){
    const b=node("button",cls,label);
    b.type="button";
    return b;
  }
  function css(text){
    const style=node("style","",text);
    document.head.append(style);
  }

  css(
    ".wp-choices{display:grid;gap:12px;background:#0c1524;color:#f5f8ff;padding:14px;border-radius:16px;border:1px solid #2a394e;min-width:0}"+
    ".wp-choices .wp-choices-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:16px}"+
    ".wp-choices small,.wp-date-help{font-size:13px;color:#bdccde;line-height:1.45}"+
    ".wp-choices .wp-count{background:#163448;color:#91e1fd;padding:4px 9px;border-radius:20px;font-size:13px;white-space:nowrap}"+
    ".wp-choices .wp-choice-line{display:grid;grid-template-columns:minmax(0,1fr) 42px;gap:8px;align-items:center}"+
    ".wp-choices .wp-choice-list{display:grid;gap:9px}"+
    ".wp-choices .wp-choice-list:empty{display:none}"+
    ".wp-choices .wp-choice-line input,.wp-choices select{width:100%;min-width:0;box-sizing:border-box;font-size:16px;padding:10px 12px;border-radius:11px;background:#060d19;border:1px solid #38617b;color:#f8fafc;min-height:46px}"+
    ".wp-choices button.wp-remove-choice{background:#351924;color:#ffadb3;border:1px solid #793443;font-size:22px;padding:0;border-radius:11px;height:42px;min-width:0}"+
    ".wp-choices .wp-add-choice{width:100%;min-height:44px;border:1px solid #51c5f6;background:#112538;color:#abebff;font-weight:750;border-radius:12px}"+
    ".wp-choices .wp-add-choice:disabled{opacity:.6}"+
    ".wp-choices .wp-choice-mode{display:grid;gap:6px;font-size:14px;font-weight:700}"+
    ".wp-choices .wp-choice-mode[hidden]{display:none}"
  );
  function attach(form){
    if(form.querySelector(".wp-choices"))return;
    const record=state.productEdit||{};
    const notes=form.elements.notas_servicio;
    const saved=unpack(notes?.value||record.notas_servicio);
    if(form.dataset.cvServicio==="1"){
      const client=state.account?.client||state.account||{};
      if(![true,"true",1,"1"].includes(client.carrito_activo))return;
      if(!form.elements.stock){
        const label=node("label","field","Cupos disponibles");
        const slots=node("input");slots.type="number";slots.name="stock";slots.min="0";slots.step="1";
        slots.value=String(record.stock??1);slots.required=true;
        label.append(slots);form.querySelector("button[type=submit]").before(label);
      }
    }
    if(notes)notes.value=saved.note;
    const date=form.elements.fecha_servicio;
    if(date){
      if(saved.ignoreDate)date.value="";
      const label=date.closest(".field")?.querySelector("label");
      if(label)label.textContent="Fecha sugerida (opcional)";
      date.after(node("small","wp-date-help","El comprador podrá elegir este día u otro a partir de hoy. La fecha es una solicitud."));
    }
    const group=node("section","wp-choices");
    const head=node("div","wp-choices-head");
    const count=node("strong","wp-count");
    head.append(node("strong","","Subopciones"),count);
    const help=node("small","","Añade hasta 10 alternativas, como sabores, ingredientes o tipos de lavado. Todas mantienen el precio de la ficha.");
    const list=node("div","wp-choice-list");
    const add=button("wp-add-choice","＋ Añadir opción");
    const mode=node("label","wp-choice-mode","El comprador podrá");
    const selector=node("select");
    selector.add(new Option("Elegir una opción","one"));
    selector.add(new Option("Elegir una o varias","many"));
    selector.value=saved.multi?"many":"one";
    mode.append(selector);
    group.append(head,help,mode,list,add);
    form.querySelector("button[type=submit]").before(group);
    const fields=()=>Array.from(list.querySelectorAll("input"));
    function sync(){
      const inputs=fields(),seen=new Set();
      count.textContent=inputs.length+" / 10";
      mode.hidden=inputs.length<2;
      add.disabled=inputs.length>=10;
      add.textContent=add.disabled?"10 opciones añadidas":"＋ Añadir opción";
      inputs.forEach((input,i)=>{
        const name=clean(input.value),k=key(name);
        input.placeholder="Opción "+(i+1);
        input.setAttribute("aria-label",input.placeholder);
        input.nextElementSibling.setAttribute("aria-label","Quitar opción "+(i+1));
        const error=!name?"Escribe la opción o quita esta fila.":
          /[<>·,]/.test(name)||name.includes(marker)?"Usa un nombre sin comas, puntos medios ni etiquetas.":
          seen.has(k)?"Ya añadiste esta opción.":"";
        input.setCustomValidity(error);
        seen.add(k);
      });
    }
    function insert(value=""){
      if(list.childElementCount>=10)return;
      const line=node("div","wp-choice-line");
      const input=node("input");input.type="text";input.maxLength=48;input.required=true;
      input.value=value;
      const del=button("wp-remove-choice","×");
      del.onclick=()=>{line.remove();sync();add.focus({preventScroll:true});};
      input.oninput=sync;
      line.append(input,del);
      list.append(line);
      sync();
      if(!value)input.focus();
    }
    add.onclick=()=>insert();
    saved.options.forEach(insert);
    sync();
    form.addEventListener("submit",event=>{
      sync();
      if(!form.reportValidity()){
        event.preventDefault();event.stopImmediatePropagation();
      }
    },true);
    // FormData se genera en el guardado normal de la ficha, incluida la subida de la foto.
    form.addEventListener("formdata",event=>{
      const options=fields().map(input=>clean(input.value));
      const note=(notes?.value??saved.note).trim();
      const ignoreDate=date?!!record.fecha_servicio&&!date.value:!!saved.ignoreDate;
      if(options.length||saved.encoded||ignoreDate){
        // La API ignora el texto vacío al actualizar. Una lista vacía permite quitar la última opción.
        const suffix=options.length||!note||ignoreDate?marker+JSON.stringify({ignoreDate,multi:options.length>1&&selector.value==="many",options}):"";
        event.formData.set("notas_servicio",[note,suffix].filter(Boolean).join("\n"));
      }
      const desc=String(record.descripcion||"");
      if(desc.includes("@@MOCKUP@@")&&!String(event.formData.get("descripcion")).includes("@@MOCKUP@@")){
        event.formData.set("descripcion",String(event.formData.get("descripcion")).trim()+"\n"+desc.slice(desc.indexOf("@@MOCKUP@@")));
      }
    });
  }
  const start=()=>{
    const mount=()=>{
      const form=document.getElementById("product-one-form");
      if(form&&!form.dataset.wpOptionReady){form.dataset.wpOptionReady="1";attach(form);}
    };
    new MutationObserver(mount).observe(document.getElementById("app")||document.body,{childList:true,subtree:true});
    mount();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();

/* WebPocket · Preparación local de archivos */
;(()=>{
 "use strict";
 const kinds=/^(image\/(jpeg|png)|video\/(mp4|webm|quicktime|x-m4v))$/i;
 const eligible=input=>input?.type==="file"&&Array.from(input.files||[]).some(f=>kinds.test(f.type));
 const replay=new WeakSet();
 let processing=false;
 const smaller=(file,blob,name,type)=>blob&&blob.size>0&&blob.size<file.size?
   new File([blob],name,{type,lastModified:file.lastModified}):file;
 function fit(w,h,limit,even=false){
   if(!w||!h)throw Error("Dimensiones no disponibles");
   const scale=Math.min(1,limit/Math.max(w,h));
   const size=n=>even?Math.max(2,2*Math.floor(n*scale/2)):Math.max(1,Math.round(n*scale));
   const c=document.createElement("canvas");c.width=size(w);c.height=size(h);return c;
 }
 function ready(media,event,ms=15000){
   return new Promise((resolve,reject)=>{
     const done=ok=>{
       clearTimeout(timer);media.removeEventListener(event,success);media.removeEventListener("error",failure);
       if(ok)resolve();else reject(Error("No se pudo leer el archivo"));
     };
     const success=()=>done(true),failure=()=>done(false);
     const timer=setTimeout(failure,ms);
     media.addEventListener(event,success);media.addEventListener("error",failure);
   });
 }
 async function photo(file,url){
   if(file.type==="image/png"){
     const bytes=new Uint8Array(await file.slice(0,65536).arrayBuffer());
     if(new TextDecoder("latin1").decode(bytes).includes("acTL"))return file;
   }
   const image=new Image();const opened=ready(image,"load");image.src=url;await opened;
   const c=fit(image.naturalWidth,image.naturalHeight,1600);
   try{
     c.getContext("2d").drawImage(image,0,0,c.width,c.height);
     const blob=await new Promise(resolve=>c.toBlob(resolve,file.type,.8));
     if(!blob||blob.type!==file.type)throw Error("Formato incompatible");
     return smaller(file,blob,file.name,file.type);
   }finally{c.width=c.height=1;}
 }
 async function movie(file,url,progress){
   const choices=["video/mp4;codecs=\"avc1.42E01F,mp4a.40.2\"","video/mp4","video/webm;codecs=vp8,opus","video/webm"];
   const mimeType=choices.find(m=>window.MediaRecorder?.isTypeSupported?.(m));
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!mimeType||!Audio||!window.HTMLCanvasElement?.prototype.captureStream)throw Error("Conversión no compatible");
   const v=document.createElement("video");v.playsInline=true;v.preload="auto";
   const ctx=new Audio();
   let c,rec,stream,destination,frame,timeout,interrupt;
   try{
     const resumed=ctx.resume();
     const loaded=ready(v,"loadeddata",25000);
     v.src=url;
     await Promise.all([loaded,Promise.race([resumed,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Audio no disponible")),4000)})])]);
     clearTimeout(timeout);
     // Algunos WebM locales no declaran su duración hasta avanzar al final.
     if(v.duration===Infinity){
       const end=ready(v,"seeked",7000);v.currentTime=1e9;await end;
       const start=ready(v,"seeked",7000);v.currentTime=0;await start;
     }
     if(ctx.state!=="running"||!Number.isFinite(v.duration)||v.duration<=0||document.hidden)throw Error("Video no disponible");
     c=fit(v.videoWidth,v.videoHeight,1280,true);
     const bitrate=Math.min(1500000,Math.max(350000,c.width*c.height*1.8));
     if(file.size*8/v.duration<=(bitrate+96000)*1.05)return file;
     const g=c.getContext("2d",{alpha:false});
     destination=ctx.createMediaStreamDestination();
     ctx.createMediaElementSource(v).connect(destination);
     stream=c.captureStream(24);
     const audio=destination.stream.getAudioTracks()[0];if(!audio)throw Error("Sin audio");
     stream.addTrack(audio);
     const draw=()=>{g.drawImage(v,0,0,c.width,c.height);progress(Math.floor(100*v.currentTime/v.duration));frame=requestAnimationFrame(draw)};
     draw();
     rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:Math.round(bitrate),audioBitsPerSecond:96000});
     const chunks=[];
     await new Promise((resolve,reject)=>{
       const fail=()=>reject(Error("Grabación interrumpida"));
       interrupt=()=>{if(document.hidden)fail()};
       document.addEventListener("visibilitychange",interrupt);
       timeout=setTimeout(fail,30000+v.duration*1500);
       rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
       rec.onerror=fail;v.onerror=fail;
       rec.onstop=()=>v.ended&&chunks.length?resolve():fail();
       v.onended=()=>{if(rec.state==="recording")rec.stop();else fail()};
       rec.start(1000);v.play().catch(fail);
     });
     const type=mimeType.split(";")[0],name=file.name.replace(/\.[^.]*$/,"")+"."+type.split("/")[1];
     const blob=new Blob(chunks,{type});
     const result=smaller(file,blob,name,type);
     if(result!==file){
       const verify=document.createElement("video"),check=URL.createObjectURL(result);
       try{
         verify.muted=true;verify.preload="auto";
         const playable=ready(verify,"loadeddata");verify.src=check;await playable;
         if(!verify.videoWidth||!verify.videoHeight||Number.isFinite(verify.duration)&&Math.abs(verify.duration-v.duration)>Math.max(1,v.duration*.08))throw Error("Video incompleto");
       }finally{verify.removeAttribute("src");verify.load();URL.revokeObjectURL(check);}
     }
     return result;
   }finally{
     clearTimeout(timeout);cancelAnimationFrame(frame);
     if(interrupt)document.removeEventListener("visibilitychange",interrupt);
     v.onended=null;v.onerror=null;
     if(rec&&rec.state!=="inactive")try{rec.stop()}catch{}
     v.pause();v.removeAttribute("src");v.load();
     for(const s of [stream,destination?.stream])s?.getTracks().forEach(t=>t.stop());
     if(c)c.width=c.height=1;
     void ctx.close().catch(()=>{});
   }
 }
 const size=n=>n>=1048576?(n/1048576).toFixed(2)+" MB":Math.max(1,Math.round(n/1024))+" KB";
 function report(message){
   let badge=document.getElementById("wp-media-progress");
   if(!badge){
     badge=document.createElement("div");badge.id="wp-media-progress";badge.setAttribute("role","status");
     badge.style.cssText="position:fixed;z-index:2147483647;bottom:16px;left:50%;transform:translateX(-50%);width:min(380px,90vw);box-sizing:border-box;padding:13px 16px;border-radius:14px;border:1px solid #43d9ff;background:#101827;color:white;font:600 14px/1.5 system-ui;text-align:center;pointer-events:none";
     document.body.append(badge);
   }
   if(badge.textContent!==message)badge.textContent=message;
   return badge;
 }
 for(const type of ["submit","click"])window.addEventListener(type,e=>{
   if(processing){e.stopImmediatePropagation();e.preventDefault()}
 },true);
 window.addEventListener("input",e=>{
   if(!replay.has(e.target)&&eligible(e.target))e.stopImmediatePropagation();
 },true);
 window.addEventListener("change",async e=>{
   const input=e.target;
   if(replay.has(input)||!eligible(input))return;
   e.stopImmediatePropagation();
   if(processing){input.value="";return;}
   const files=Array.from(input.files);
   const total=files.reduce((n,f)=>n+f.size,0);
   const badge=report("Preparando archivos…");
   processing=true;
   const blocked=input.disabled;input.disabled=true;
   let accepted=false;
   try{
     const dt=new DataTransfer();let bytes=0;
     for(const [i,file] of files.entries()){
       let result=file;
       if(kinds.test(file.type)){
         const url=URL.createObjectURL(file);
         try{
           const label="Comprimiendo "+(i+1)+" de "+files.length;
           report(label+"…");
           result=file.type.startsWith("image/")?await photo(file,url):await movie(file,url,pct=>report(label+" · "+pct+" %. Mantén abierta esta pestaña."));
         }finally{URL.revokeObjectURL(url);}
       }
       dt.items.add(result);bytes+=result.size;
     }
     if(bytes<total){
       input.files=dt.files;
       if(input.files.length!==files.length||Array.from(input.files).reduce((n,f)=>n+f.size,0)!==bytes)throw Error("El dispositivo no permite sustituir el archivo");
       report("Listo · "+size(total)+" → "+size(bytes));
     }else report("Se conserva el tamaño original · "+size(bytes));
     accepted=true;
   }catch(error){
     console.warn("WebPocket",error.message);
     accepted=window.confirm("No se pudo completar la compresión en este dispositivo. ¿Usar los archivos originales sin comprimir?");
     if(!accepted)input.value="";
     report(accepted?"Se usarán los archivos originales.":"Selección cancelada.");
   }finally{
     processing=false;input.disabled=blocked;
     if(accepted&&input.isConnected){
       replay.add(input);
       try{for(const type of ["input","change"])input.dispatchEvent(new Event(type,{bubbles:true}));}
       finally{replay.delete(input)}
     }
     clearTimeout(badge.wpTimer);
     badge.wpTimer=setTimeout(()=>{if(!processing&&badge.isConnected)badge.remove()},4000);
   }
 },true);
})();
