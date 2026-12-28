import { Injectable } from '@angular/core';
import crudo from '../../assets/cv.json';
import { Cv, normalizarCv } from '../datos/cv.model';

/** Los datos viajan dentro de la app: no hay petición que pueda fallar ni repetirse. */
@Injectable({ providedIn: 'root' })
export class DatajsonService {
  readonly cv: Cv = normalizarCv(crudo);
}
