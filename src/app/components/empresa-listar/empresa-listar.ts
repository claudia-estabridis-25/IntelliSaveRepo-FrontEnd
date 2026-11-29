import { Component, OnInit, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CompanyService } from '../../services/company.service';
import { LoginService } from '../../services/login.service';
import { Company } from '../../models/company';
import { IdiomaService } from '../../services/idioma.service';
import { TraducirPipe } from '../../pipes/traducir.pipe';
import { Paginacion } from '../../utils/paginacion';
import { EmpresaEstadisticas } from '../empresa-estadisticas/empresa-estadisticas';

@Component({
  selector: 'app-empresa-listar',
  imports: [MatTableModule, MatPaginatorModule, MatButtonModule, MatTabsModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule, NgTemplateOutlet, RouterLink, TraducirPipe, EmpresaEstadisticas],
  templateUrl: './empresa-listar.html',
  styleUrl: './empresa-listar.css'
})
export class EmpresaListar implements OnInit {
  empresas = signal<Company[]>([]);
  cargando = signal(true);
  mensaje = signal('');
  error = signal('');
  esAdmin = false;
  columnas: string[] = ['ruc', 'nombre', 'direccion', 'correo'];

  ruc = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[0-9]{11}$/)] });
  resultadoRuc = signal<Company[] | null>(null);
  buscando = signal(false);
  errorBusqueda = signal('');

  visibles = computed(() => this.resultadoRuc() ?? this.empresas());

  paginacion = new Paginacion(() => this.visibles());

  constructor(
    private companyService: CompanyService,
    private loginService: LoginService,
    private idiomaService: IdiomaService
  ) {}

  ngOnInit(): void {
    this.mensaje.set(history.state?.mensaje ?? '');
    this.esAdmin = this.loginService.tieneRol('ADMIN');
    if (this.esAdmin) {
      this.columnas = [...this.columnas, 'acciones'];
    }
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.companyService.listar().subscribe({
      next: datos => {
        this.empresas.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(this.idiomaService.t('No se pudo cargar la lista de empresas.'));
        this.cargando.set(false);
      }
    });
  }

  eliminar(empresa: Company): void {
    if (!confirm(this.idiomaService.t('¿Eliminar la empresa {0}? También se eliminarán sus sedes, áreas, usuarios, equipos y consumos. Esta acción no se puede deshacer.', [empresa.comercialNamecompany]))) {
      return;
    }
    this.mensaje.set('');
    this.error.set('');
    this.companyService.eliminar(empresa.idCompany).subscribe({
      next: () => {
        this.empresas.update(lista => lista.filter(e => e.idCompany !== empresa.idCompany));
        this.resultadoRuc.update(lista => lista ? lista.filter(e => e.idCompany !== empresa.idCompany) : null);
        this.mensaje.set(this.idiomaService.t('Se eliminó la empresa {0}.', [empresa.comercialNamecompany]));
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(
          this.idiomaService.t(
            err.status === 403
              ? 'No tienes acceso para eliminar esta empresa.'
              : 'No se pudo eliminar la empresa.'
          )
        );
      }
    });
  }

  buscarRuc(): void {
    if (this.ruc.invalid) {
      this.ruc.markAsTouched();
      return;
    }
    this.buscando.set(true);
    this.errorBusqueda.set('');
    this.companyService.buscarPorRuc(this.ruc.value).subscribe({
      next: datos => {
        this.resultadoRuc.set(datos);
        this.buscando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.resultadoRuc.set(null);
        this.buscando.set(false);
        this.errorBusqueda.set(
          err.status === 404
            ? this.idiomaService.t('No existe una empresa con el RUC {0}.', [this.ruc.value])
            : this.idiomaService.t('No se pudo buscar la empresa.')
        );
      }
    });
  }

  limpiarBusqueda(): void {
    this.ruc.reset();
    this.resultadoRuc.set(null);
    this.errorBusqueda.set('');
  }
}
