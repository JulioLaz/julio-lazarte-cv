import { AfterViewInit, Component, NgZone, OnDestroy } from '@angular/core';
import { Proyecto } from './datos/cv.model';
import { DatajsonService } from './shared/datajson.service';

const SITIO = 'https://cv-lazarte-julio.web.app/';

@Component({ selector: 'app-root', templateUrl: './app.component.html' })
export class AppComponent implements AfterViewInit, OnDestroy {
  // Para actualizar el CV: subir el PDF a Drive como público y pegar aquí el vínculo.
  readonly url_cv_es = 'https://drive.google.com/file/d/1Frn7GwkGdFJ_ph-keNaqzzoyv1a_Oaec/view?usp=sharing';
  readonly url_cv_en = 'https://drive.google.com/file/d/1iVRX_S08NqTAuqjFV8aljnttKvADRMWB/view?usp=sharing';
  readonly linkedin = 'https://www.linkedin.com/in/juliodatascientist';
  readonly github = 'https://github.com/JulioLaz';

  readonly secciones = [
    { id: 'proyectos', nombre: 'Casos' },
    { id: 'trayectoria', nombre: 'Experiencia' },
    { id: 'habilidades', nombre: 'Stack' },
    { id: 'formacion', nombre: 'Formación' },
    { id: 'contacto', nombre: 'Contacto' },
  ];

  readonly cv = this.datos.cv;
  readonly mailto = this.cv.persona.email
    ? `mailto:${this.cv.persona.email}?subject=${encodeURIComponent('Contacto desde tu CV')}`
    : this.linkedin;

  /** Los proyectos con "caso" se cuentan en detalle; los de "seleccion", en tarjetas; el resto, en lista. */
  readonly casos = this.cv.proyectos.filter((p) => p.caso);
  readonly seleccion = this.cv.proyectos.filter((p) => !p.caso && p.seleccion);
  readonly archivo = this.cv.proyectos.filter((p) => !p.caso && !p.seleccion);

  readonly puestos = this.cv.experiencia.filter((e) => !e.anterior);
  readonly previos = this.cv.experiencia.filter((e) => e.anterior);
  readonly estudios = this.cv.educacion.filter((e) => e.principal);
  readonly otrosEstudios = this.cv.educacion.filter((e) => !e.principal);

  /** Para cambiar la foto: imagen cuadrada de 400 px con un nombre nuevo, así no queda la anterior en caché. */
  readonly foto = 'assets/img/julio-retrato.webp';
  activa = '';
  copiado: '' | 'si' | 'no' = '';

  private observador?: IntersectionObserver;
  private avisoCopia?: ReturnType<typeof setTimeout>;

  constructor(private datos: DatajsonService, private zona: NgZone) {}

  ngAfterViewInit(): void {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
    this.observador = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.find((e) => e.isIntersecting);
        if (visible) this.zona.run(() => (this.activa = visible.target.id));
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    // La portada también se observa: al volver arriba no queda marcada la última sección.
    [{ id: 'inicio' }, ...this.secciones].forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) this.observador?.observe(el);
    });
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
    clearTimeout(this.avisoCopia);
  }

  /** Los archivos del propio sitio se piden con ruta relativa: así también funcionan en local. */
  propio(url: string): string {
    return url.startsWith(SITIO) ? url.slice(SITIO.length) : url;
  }

  pedirAcceso(p: Proyecto): string {
    return this.cv.persona.email
      ? `mailto:${this.cv.persona.email}?subject=${encodeURIComponent('Acceso a ' + p.nombre)}`
      : this.linkedin;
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

  porId(_: number, item: { id: number }): number {
    return item.id;
  }
}
