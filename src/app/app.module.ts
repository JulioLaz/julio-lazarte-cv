import { NgModule } from '@angular/core';
import { BrowserModule, provideClientHydration } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { ImagenComponent } from './imagen/imagen.component';

@NgModule({
  declarations: [AppComponent, ImagenComponent],
  imports: [BrowserModule],
  providers: [provideClientHydration()],
  bootstrap: [AppComponent],
})
export class AppModule {}
