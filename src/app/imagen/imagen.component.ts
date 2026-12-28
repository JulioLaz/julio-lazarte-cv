import { AfterViewInit, Component, ElementRef, Input, ViewChild } from '@angular/core';
import mapa from '../datos/imagenes.json';

interface Archivo { src: string; w?: number; h?: number; anim?: string; }

/**
 * Muestra la versión local de una imagen de cv.json. Si no está en el mapa usa la URL original,
 * y si tampoco carga muestra las iniciales: nunca queda un icono de imagen rota.
 */
@Component({
  selector: 'app-imagen',
  template: `
    <img *ngIf="archivo && !fallo; else sinImagen" #img loading="lazy" decoding="async"
         [src]="animando ? archivo.anim : archivo.src" [attr.width]="archivo.w" [attr.height]="archivo.h"
         [alt]="alt" (error)="alFallar()">
    <ng-template #sinImagen><span class="iniciales" aria-hidden="true">{{ iniciales }}</span></ng-template>
    <button *ngIf="archivo?.anim && !fallo" type="button" class="animar" (click)="animando = !animando"
            [attr.aria-pressed]="animando" [attr.aria-label]="(animando ? 'Detener' : 'Ver') + ' animación de ' + nombre">
      {{ animando ? 'Detener' : 'Ver animación' }}
    </button>`,
})
export class ImagenComponent implements AfterViewInit {
  @Input() nombre = '';
  @Input() alt = '';
  @Input() set url(u: string) {
    const locales = mapa as Record<string, Archivo | null>;
    this.archivo = u in locales ? locales[u] : u ? { src: u } : null;
    this.fallo = this.animando = false;
  }
  @ViewChild('img') img?: ElementRef<HTMLImageElement>;
  archivo: Archivo | null = null;
  animando = false;
  fallo = false;

  get iniciales(): string {
    return this.nombre.split(/\s+/).slice(0, 2).map((p) => p[0] ?? '').join('').toUpperCase();
  }

  /** El error pudo ocurrir con el HTML ya servido y antes de que Angular escuchara. */
  ngAfterViewInit(): void {
    const el = this.img?.nativeElement;
    if (el && el.complete && el.naturalWidth === 0) Promise.resolve().then(() => (this.fallo = true));
  }

  alFallar(): void {
    if (this.animando) this.animando = false;
    else this.fallo = true;
  }
}
