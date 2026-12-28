/**
 * Contrato de cv.json. Los nombres de campo del JSON son los históricos y no cambian:
 * editar cv.json sigue siendo la única forma de actualizar el contenido.
 */
export interface Educacion { id: number; titulo: string; escuela: string; ciudad: string; duracion: string; inicio: number | null; fin: number | null; estado: string; imagen: string; url: string; }
export interface Curso { id: number; nombre: string; descripcion: string; imagen: string; }
export interface Experiencia { id: number; lugar: string; cargo: string; ciudad: string; descripcion: string; inicio: number | null; fin: number | null; actual: boolean; }
export interface Habilidad { id: number; nombre: string; imagen: string; porcentaje: number; }
export interface Servicio { id: number; titulo: string; descripcion: string; }
export interface Frase { id: number; texto: string; autor: string; }
export interface Proyecto { id: number; nombre: string; tipo: string; descripcion: string; fecha: string; tecnologias: string; imagen: string; destacado: boolean; codigo: string; presentacion: string; video: string; demo: string; demoCaida: boolean; }
export interface Persona { nombre: string; apellido: string; titulo: string; email: string; ciudad: string; sobreMi: string[]; }
export interface Cv { persona: Persona; servicios: Servicio[]; proyectos: Proyecto[]; experiencia: Experiencia[]; educacion: Educacion[]; cursos: Curso[]; habilidades: Habilidad[]; sociales: Habilidad[]; idiomas: Habilidad[]; frases: Frase[]; }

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

export function porcentaje(v: unknown): number {
  const n = parseFloat(texto(v));
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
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

const habilidad = (f: Fila) => {
  const nombre = texto(f['nombre']);
  return nombre ? { nombre, imagen: urlSegura(f['imgurl']), porcentaje: porcentaje(f['porcentaje']) } : null;
};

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
      titulo: texto(p['title']) || 'Data Scientist & BI Analyst',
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
            destacado: f['best_project'] === 'True' || f['best_project'] === true,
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
          }
        : null;
    }),
    cursos: filas<Curso>(d['cursos'], (f) => {
      const nombre = texto(f['cursos']);
      return nombre ? { nombre, descripcion: texto(f['descripcion']), imagen: urlSegura(f['img_curso']) } : null;
    }),
    habilidades: filas<Habilidad>(d['hard_andsskills'], habilidad),
    sociales: filas<Habilidad>(d['skill_social'], habilidad),
    idiomas: filas<Habilidad>(d['idiomas'], habilidad),
    frases: filas<Frase>(d['frases'], (f) => {
      const t = texto(f['frases']).replace(/^["“]+|["”]+$/g, '');
      return t ? { texto: t, autor: texto(f['autor']) } : null;
    }),
  };
}

/** Años cumplidos. Compara partes de la fecha para no depender de la zona horaria. */
export function edad(nacimiento: string, hoy: Date): number {
  const [a, m, d] = nacimiento.split('-').map(Number);
  const mes = hoy.getMonth() + 1;
  return hoy.getFullYear() - a - (mes > m || (mes === m && hoy.getDate() >= d) ? 0 : 1);
}
