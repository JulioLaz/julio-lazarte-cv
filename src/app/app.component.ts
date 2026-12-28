import { AfterViewInit, ChangeDetectorRef, Component, NgZone, OnDestroy } from '@angular/core';
import { edad, Experiencia, Proyecto } from './datos/cv.model';
import { PRESENTACION } from './datos/presentacion';
import { DatajsonService } from './shared/datajson.service';

const TIPOS: Record<string, string> = {
  'Data Science project': 'Ciencia de datos',
  'Machine Learning project': 'Machine learning',
  MLOps: 'Machine learning',
};
const TODOS = 'Todos';

@Component({ selector: 'app-root', templateUrl: './app.component.html' })
export class AppComponent implements AfterViewInit, OnDestroy {
  // Para actualizar el CV: subir el PDF a Drive como público y pegar aquí el vínculo.
  readonly url_cv_es = 'https://drive.google.com/file/d/1Frn7GwkGdFJ_ph-keNaqzzoyv1a_Oaec/view?usp=sharing';
  readonly url_cv_en = 'https://drive.google.com/file/d/1iVRX_S08NqTAuqjFV8aljnttKvADRMWB/view?usp=sharing';
  readonly linkedin = 'https://www.linkedin.com/in/juliodatascientist';
  readonly github = 'https://github.com/JulioLaz';
  readonly youtube = 'https://www.youtube.com/channel/UC0e27iTdQOx_cWnbppGaptA';
  /** Los porcentajes siguen en cv.json; con true vuelven a verse junto a cada habilidad. */
  readonly mostrarPorcentajes = false;

  readonly secciones = [
    { id: 'servicios', nombre: 'Servicios' },
    { id: 'proyectos', nombre: 'Proyectos' },
    { id: 'trayectoria', nombre: 'Trayectoria' },
    { id: 'formacion', nombre: 'Formación' },
    { id: 'habilidades', nombre: 'Habilidades' },
  ];

  readonly cv = this.datos.cv;
  readonly mailto = this.cv.persona.email
    ? `mailto:${this.cv.persona.email}?subject=${encodeURIComponent('Consulta de servicios BI/Data Science')}`
    : this.linkedin;
  readonly edad = edad('1978-02-16', new Date());

  readonly categorias = [TODOS, ...new Set(this.cv.proyectos.map((p) => this.categoria(p)))];
  filtro = TODOS;
  readonly destacados = this.cv.proyectos.filter((p) => p.destacado);
  private readonly demas = this.cv.proyectos.filter((p) => !p.destacado);
  readonly recientes = this.demas.slice(0, 4);
  readonly anteriores = this.demas.slice(4);

  readonly hasta = new Date().getFullYear();
  readonly desde = Math.min(this.hasta - 1, ...this.cv.experiencia.map((e) => e.inicio ?? this.hasta));

  foto = 'assets/img/julio.webp';
  activa = '';
  frase = 0;
  copiado: '' | 'si' | 'no' = '';
  voz: 'inactiva' | 'hablando' | 'no-disponible' = 'inactiva';

  private observador?: IntersectionObserver;
  private reloj?: ReturnType<typeof setInterval>;
  private avisoCopia?: ReturnType<typeof setTimeout>;

  constructor(private datos: DatajsonService, private zona: NgZone, private cambios: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return; // durante la generación del HTML no hay navegador
    if ('IntersectionObserver' in window) {
      this.observador = new IntersectionObserver(
        (entradas) => {
          const visible = entradas.find((e) => e.isIntersecting);
          if (visible) this.zona.run(() => (this.activa = visible.target.id));
        },
        { rootMargin: '-30% 0px -60% 0px' },
      );
      this.secciones.forEach((s) => {
        const el = document.getElementById(s.id);
        if (el) this.observador?.observe(el);
      });
    }
    const animar = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animar) {
      // El gesto de la foto se descarga al final y se reproduce una vez.
      const gesto = () => {
        const img = new Image();
        img.onload = () => this.zona.run(() => (this.foto = img.src));
        img.src = 'assets/img/julio-anim.webp';
      };
      if (document.readyState === 'complete') gesto();
      else window.addEventListener('load', gesto, { once: true });
    }
    if (this.cv.frases.length > 1 && animar) {
      this.zona.runOutsideAngular(() => {
        this.reloj = setInterval(() => {
          if (document.hidden) return;
          this.frase = (this.frase + 1) % this.cv.frases.length;
          this.cambios.detectChanges();
        }, 8000);
      });
    }
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
    clearInterval(this.reloj);
    clearTimeout(this.avisoCopia);
    if (this.voz === 'hablando') window.speechSynthesis.cancel();
  }

  categoria(p: Proyecto): string {
    return TIPOS[p.tipo] ?? 'Desarrollo';
  }

  get filtrados(): Proyecto[] {
    return this.cv.proyectos.filter((p) => this.categoria(p) === this.filtro);
  }

  cantidad(categoria: string): number {
    return categoria === TODOS ? this.cv.proyectos.length : this.cv.proyectos.filter((p) => this.categoria(p) === categoria).length;
  }

  /** Posición de la barra en la línea de tiempo, en porcentaje. */
  barra(e: Experiencia): { izquierda: number; ancho: number } | null {
    const fin = e.actual ? this.hasta : e.fin;
    const inicio = e.inicio ?? fin;
    if (inicio === null || fin === null) return null;
    const total = this.hasta - this.desde;
    const izquierda = ((inicio - this.desde) / total) * 100;
    return { izquierda: Math.min(izquierda, 98), ancho: Math.max(2, Math.min(100, ((fin - this.desde) / total) * 100) - izquierda) };
  }

  periodo(e: { inicio: number | null; fin: number | null; actual?: boolean }): string {
    const fin = e.actual ? 'actualidad' : e.fin ?? '';
    if (e.inicio === null) return fin ? `hasta ${fin}` : '';
    return e.inicio === fin || fin === '' ? `${e.inicio}` : `${e.inicio} – ${fin}`;
  }

  async copiarEmail(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.cv.persona.email);
      this.copiado = 'si';
    } catch {
      this.copiado = 'no'; // sin permiso: el correo queda visible para copiarlo a mano
    }
    clearTimeout(this.avisoCopia);
    this.avisoCopia = setTimeout(() => (this.copiado = ''), 5000);
  }

  alternarVoz(): void {
    const sintesis = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!sintesis || typeof SpeechSynthesisUtterance === 'undefined') {
      this.voz = 'no-disponible';
      return;
    }
    sintesis.cancel();
    if (this.voz === 'hablando') {
      this.voz = 'inactiva';
      return;
    }
    const lectura = new SpeechSynthesisUtterance(PRESENTACION);
    const voces = sintesis.getVoices().filter((v) => v.lang.startsWith('es'));
    const preferida = ['google español', 'helena', 'paloma', 'monica']
      .map((n) => voces.find((v) => v.name.toLowerCase().includes(n)))
      .find(Boolean);
    lectura.lang = 'es-ES';
    lectura.rate = 1.1;
    lectura.volume = 0.8;
    lectura.voice = preferida ?? voces[0] ?? null;
    lectura.onend = () => this.zona.run(() => (this.voz = 'inactiva'));
    lectura.onerror = (e) =>
      this.zona.run(() => (this.voz = e.error === 'canceled' || e.error === 'interrupted' ? 'inactiva' : 'no-disponible'));
    this.voz = 'hablando';
    sintesis.speak(lectura);
  }

  porId(_: number, item: { id: number }): number {
    return item.id;
  }
}
