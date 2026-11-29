import { Component, OnInit, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { BranchService } from '../../services/branch.service';
import { CompanyService } from '../../services/company.service';
import { IdiomaService } from '../../services/idioma.service';
import { TraducirPipe } from '../../pipes/traducir.pipe';
import { Paginacion } from '../../utils/paginacion';
import { Branch } from '../../models/branch';
import { SedeEstadisticas } from '../sede-estadisticas/sede-estadisticas';

@Component({
  selector: 'app-sede-listar',
  imports: [MatTableModule, MatPaginatorModule, MatButtonModule, MatTabsModule, NgTemplateOutlet, RouterLink, TraducirPipe, SedeEstadisticas],
  templateUrl: './sede-listar.html',
  styleUrl: './sede-listar.css'
})
export class SedeListar implements OnInit {
  sedes = signal<Branch[]>([]);
  empresas = signal<Map<number, string>>(new Map());
  cargando = signal(true);
  mensaje = signal('');
  error = signal('');

  columnas = computed(() =>
    this.empresas().size > 1
      ? ['nombre', 'direccion', 'empresa', 'acciones']
      : ['nombre', 'direccion', 'acciones']
  );

  paginacion = new Paginacion(() => this.sedes());

  constructor(private branchService: BranchService, private companyService: CompanyService, private idiomaService: IdiomaService) {}

  ngOnInit(): void {
    this.mensaje.set(history.state?.mensaje ?? '');
    this.cargar();
    this.companyService.listar().subscribe({
      next: datos => this.empresas.set(new Map(datos.map(empresa => [empresa.idCompany, empresa.comercialNamecompany])))
    });
  }

  cargar(): void {
    this.cargando.set(true);
    this.branchService.listar().subscribe({
      next: datos => {
        this.sedes.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(this.idiomaService.t('No se pudo cargar la lista de sedes.'));
        this.cargando.set(false);
      }
    });
  }

  nombreEmpresa(idCompany: number): string {
    return this.empresas().get(idCompany) ?? this.idiomaService.t('Empresa {0}', [idCompany]);
  }

  eliminar(sede: Branch): void {
    if (!confirm(this.idiomaService.t('¿Eliminar la sede {0}?', [sede.nameBranch]))) {
      return;
    }
    this.mensaje.set('');
    this.error.set('');
    this.branchService.eliminar(sede.idBranch).subscribe({
      next: () => {
        this.sedes.update(lista => lista.filter(s => s.idBranch !== sede.idBranch));
        this.mensaje.set(this.idiomaService.t('Se eliminó la sede {0}.', [sede.nameBranch]));
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 403) {
          this.error.set(this.idiomaService.t('No tienes acceso para eliminar esta sede.'));
        } else if (err.status === 409) {
          this.error.set(this.idiomaService.t('No se puede eliminar la sede {0} porque tiene áreas, tarifas o registros de clima.', [sede.nameBranch]));
        } else {
          this.error.set(this.idiomaService.t('No se pudo eliminar la sede.'));
        }
      }
    });
  }
}
