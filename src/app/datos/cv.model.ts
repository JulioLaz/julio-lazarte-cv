/**
 * Contrato de cv.json. Los nombres de campo del JSON son los históricos y no cambian:
 * editar cv.json sigue siendo la única forma de actualizar el contenido.
 */
export interface Metrica { id: number; valor: string; texto: string; }
export interface Stack { id: number; titulo: string; items: string[]; }
export interface Caso { problema: string; hechos: string[]; prueba: string; stack: string[]; accion: string; nota: string; privado: boolean; poster: string; }
export interface Interno { titulo: string; texto: string; }
export interface Educacion { id: number; titulo: string; escuela: string; ciudad: string; duracion: string; inicio: number | null; fin: number | null; estado: string; imagen: string; url: string; principal: boolean; }
export interface Curso { id: number; nombre: string; descripcion: string; imagen: string; }
export interface Experiencia { id: number; lugar: string; cargo: string; ciudad: string; descripcion: string; inicio: number | null; fin: number | null; actual: boolean; periodo: string; logros: string[]; internos: Interno[]; stack: string[]; anterior: boolean; }
export interface Idioma { id: number; nombre: string; }
export interface Servicio { id: number; titulo: string; descripcion: string; }
export interface Proyecto { id: number; nombre: string; tipo: string; descripcion: string; fecha: string; tecnologias: string; imagen: string; codigo: string; presentacion: string; video: string; demo: string; demoCaida: boolean; seleccion: boolean; caso: Caso | null; }
export interface Persona { nombre: string; apellido: string; titulo: string; titular: string; bajada: string; email: string; ciudad: string; sobreMi: string[]; }
export interface Cv { persona: Persona; servicios: Servicio[]; proyectos: Proyecto[]; experiencia: Experiencia[]; educacion: Educacion[]; cursos: Curso[]; metricas: Metrica[]; stack: Stack[]; idiomas: Idioma[]; }

type Fila = Record<string, unknown>;

const esObjeto = (v: unknown): v is Fila => typeof v === 'object' && v !== null && !Array.isArray(v);
const texto = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';

/** Solo deja pasar http(s): un `javascript:` pegado por error nunca llega a un enlace. */
export function urlSegura(v: unknown): string {
  const t = texto(v);
  try {
    return /^https?:$/.test(new URL(t).protocol) ? t : '';
  } catch {
    return '';
  }
}

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.map(texto).filter(Boolean) : []);

/** Archivo propio dentro de assets/: ni URL externas ni rutas que salgan de la carpeta. */
export function rutaLocal(v: unknown): string {
  const t = texto(v);
  return /^assets\/[\w/-]+\.(webp|png|jpg)$/.test(t) ? t : '';
}

function caso(v: unknown): Caso | null {
  if (!esObjeto(v) || !texto(v['problema'])) return null;
  return {
    problema: texto(v['problema']),
    hechos: lista(v['hechos']),
    prueba: texto(v['prueba']),
    stack: lista(v['stack']),
    accion: texto(v['accion']) || 'Abrir la app',
    nota: texto(v['nota']),
    privado: v['privado'] === true,
    poster: rutaLocal(v['poster']),
  };
}

export function anio(v: unknown): number | null {
  const t = texto(v);
  return /^(19|20)\d{2}$/.test(t) ? Number(t) : null;
}

/** Si el inicio es posterior al fin, el dato es imposible: se muestra solo el fin. */
function rango(inicio: unknown, fin: unknown): { inicio: number | null; fin: number | null } {
  const a = anio(inicio);
  const b = anio(fin);
  return { inicio: a !== null && b !== null && a > b ? null : a, fin: b };
}

/** Descarta nulos y filas sin su campo obligatorio, y garantiza ids únicos. */
function filas<T extends { id: number }>(origen: unknown, crear: (f: Fila) => Omit<T, 'id'> | null): T[] {
  if (!Array.isArray(origen)) return [];
  const usados = new Set<number>();
  const salida: T[] = [];
  let libre = -1;
  for (const f of origen.filter(esObjeto)) {
    const item = crear(f);
    if (!item) continue;
    const propio = f['id'];
    let id = typeof propio === 'number' && Number.isFinite(propio) ? propio : libre--;
    while (usados.has(id)) id = libre--;
    usados.add(id);
    salida.push({ ...item, id } as T);
  }
  return salida;
}

/** Convierte cualquier entrada, incluso corrupta, en un Cv que la interfaz siempre puede pintar. */
export function normalizarCv(crudo: unknown): Cv {
  const d: Fila = esObjeto(crudo) ? crudo : {};
  const personas = d['persona'];
  const p: Fila = Array.isArray(personas) && esObjeto(personas[0]) ? personas[0] : {};
  const email = texto(p['email']);
  return {
    persona: {
      nombre: texto(p['nombre']) || 'Julio Alberto',
      apellido: texto(p['apellido']) || 'Lazarte',
      titulo: texto(p['title']) || 'Data Scientist & BI Lead',
      titular: texto(p['titular']) || 'Convierto datos en decisiones',
      bajada: texto(p['bajada']),
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
      ciudad: texto(p['city']),
      sobreMi: texto(p['about_me']).split(/\n+/).map((t) => t.trim()).filter(Boolean),
    },
    servicios: filas<Servicio>(d['servicios'], (f) => {
      const titulo = texto(f['titulo']);
      return titulo ? { titulo, descripcion: texto(f['descripcion']) } : null;
    }),
    proyectos: filas<Proyecto>(d['proyectos'], (f) => {
      const nombre = texto(f['proyectos']);
      return nombre
        ? {
            nombre,
            tipo: texto(f['project_type']) || 'Otros',
            descripcion: texto(f['descripcion']),
            fecha: texto(f['fecha']),
            tecnologias: texto(f['lenguajes']),
            imagen: urlSegura(f['img_proyecto']),
            seleccion: f['seleccion'] === true,
            caso: caso(f['caso']),
            codigo: urlSegura(f['url_proyecto']),
            presentacion: urlSegura(f['url_presentacion']),
            video: urlSegura(f['youtube']),
            demo: urlSegura(f['app']),
            demoCaida: f['demo_caida'] === true,
          }
        : null;
    }),
    experiencia: filas<Experiencia>(d['experiencia'], (f) => {
      const lugar = texto(f['nombree']);
      const cargo = texto(f['cargoe']);
      return lugar || cargo
        ? {
            lugar,
            cargo,
            ciudad: texto(f['citye']),
            descripcion: texto(f['descripcione']),
            ...rango(f['starte'], f['ende']),
            actual: /^(present|presente|actual|actualidad)$/i.test(texto(f['ende'])),
            periodo: texto(f['periodo']),
            logros: lista(f['logros']),
            internos: (Array.isArray(f['internos']) ? f['internos'] : [])
              .filter(esObjeto)
              .map((i) => ({ titulo: texto(i['titulo']), texto: texto(i['texto']) }))
              .filter((i) => i.titulo),
            stack: lista(f['stack']),
            anterior: f['anterior'] === true,
          }
        : null;
    }),
    educacion: filas<Educacion>(d['educacion'], (f) => {
      const titulo = texto(f['titlee']);
      return titulo
        ? {
            titulo,
            escuela: texto(f['schoole']),
            ciudad: texto(f['citye']),
            duracion: texto(f['timee']),
            ...rango(f['starte'], f['ende']),
            estado: texto(f['estadoe']),
            imagen: urlSegura(f['imge']),
            url: f['enlace_caido'] === true ? '' : urlSegura(f['url']),
            principal: f['principal'] === true,
          }
        : null;
    }),
    cursos: filas<Curso>(d['cursos'], (f) => {
      const nombre = texto(f['cursos']);
      return nombre ? { nombre, descripcion: texto(f['descripcion']), imagen: urlSegura(f['img_curso']) } : null;
    }),
    metricas: filas<Metrica>(d['metricas'], (f) => {
      const valor = texto(f['valor']);
      return valor ? { valor, texto: texto(f['texto']) } : null;
    }),
    stack: filas<Stack>(d['stack'], (f) => {
      const titulo = texto(f['titulo']);
      return titulo ? { titulo, items: lista(f['items']) } : null;
    }),
    idiomas: filas<Idioma>(d['idiomas'], (f) => {
      const nombre = texto(f['nombre']);
      return nombre ? { nombre } : null;
    }),
  };
}
