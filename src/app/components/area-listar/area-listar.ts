import { Component, OnInit, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DepartmentService } from '../../services/department.service';
import { BranchService } from '../../services/branch.service';
import { CompanyService } from '../../services/company.service';
import { Department } from '../../models/department';
import { Branch } from '../../models/branch';
import { IdiomaService } from '../../services/idioma.service';
import { TraducirPipe } from '../../pipes/traducir.pipe';
import { Paginacion } from '../../utils/paginacion';

@Component({
  selector: 'app-area-listar',
  imports: [MatTableModule, MatPaginatorModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule, RouterLink, TraducirPipe],
  templateUrl: './area-listar.html',
  styleUrl: './area-listar.css'
})
export class AreaListar implements OnInit {
  areas = signal<Department[]>([]);
  sedes = signal<Map<number, Branch>>(new Map());
  empresas = signal<Map<number, string>>(new Map());
  cargando = signal(true);
  mensaje = signal('');
  error = signal('');

  columnas = computed(() =>
    this.empresas().size > 1
      ? ['nombre', 'jefe', 'sede', 'empresa', 'descripcion', 'acciones']
      : ['nombre', 'jefe', 'sede', 'descripcion', 'acciones']
  );

  nombre = new FormControl('', { nonNullable: true, validators: [Validators.required] });
  resultadoNombre = signal<Department[] | null>(null);
  buscando = signal(false);
  errorBusqueda = signal('');

  visibles = computed(() => this.resultadoNombre() ?? this.areas());

  paginacion = new Paginacion(() => this.visibles());

  constructor(
    private departmentService: DepartmentService,
    private branchService: BranchService,
    private companyService: CompanyService,
    private idiomaService: IdiomaService
  ) {}

  ngOnInit(): void {
    this.mensaje.set(history.state?.mensaje ?? '');
    this.cargar();
    this.branchService.listar().subscribe({
      next: datos => this.sedes.set(new Map(datos.map(sede => [sede.idBranch, sede])))
    });
    this.companyService.listar().subscribe({
      next: datos => this.empresas.set(new Map(datos.map(empresa => [empresa.idCompany, empresa.comercialNamecompany])))
    });
  }

  cargar(): void {
    this.cargando.set(true);
    this.departmentService.listar().subscribe({
      next: datos => {
        this.areas.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(this.idiomaService.t('No se pudo cargar la lista de áreas.'));
        this.cargando.set(false);
      }
    });
  }

  nombreSede(idBranch: number): string {
    return this.sedes().get(idBranch)?.nameBranch ?? this.idiomaService.t('Sede {0}', [idBranch]);
  }

  nombreEmpresa(idBranch: number): string {
    const sede = this.sedes().get(idBranch);
    return sede ? this.empresas().get(sede.idCompany) ?? '' : '';
  }

  eliminar(area: Department): void {
    if (!confirm(this.idiomaService.t('¿Eliminar el área {0}?', [area.nameDepartment]))) {
      return;
    }
    this.mensaje.set('');
    this.error.set('');
    this.departmentService.eliminar(area.idDepartment).subscribe({
      next: () => {
        this.areas.update(lista => lista.filter(a => a.idDepartment !== area.idDepartment));
        this.mensaje.set(this.idiomaService.t('Se eliminó el área {0}.', [area.nameDepartment]));
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 403) {
          this.error.set(this.idiomaService.t('No tienes acceso para eliminar esta área.'));
        } else if (err.status === 409) {
          this.error.set(this.idiomaService.t('No se puede eliminar el área {0} porque tiene equipos o usuarios registrados.', [area.nameDepartment]));
        } else {
          this.error.set(this.idiomaService.t('No se pudo eliminar el área.'));
        }
      }
    });
  }

  buscarNombre(): void {
    const texto = this.nombre.value.trim();
    if (!texto) {
      this.nombre.markAsTouched();
      return;
    }
    this.buscando.set(true);
    this.errorBusqueda.set('');
    this.departmentService.buscarPorNombre(texto).subscribe({
      next: datos => {
        this.resultadoNombre.set(datos);
        this.buscando.set(false);
        if (datos.length === 0) {
          this.errorBusqueda.set(this.idiomaService.t('No hay áreas que contengan "{0}".', [texto]));
        }
      },
      error: () => {
        this.resultadoNombre.set(null);
        this.buscando.set(false);
        this.errorBusqueda.set(this.idiomaService.t('No se pudo buscar el área.'));
      }
    });
  }

  limpiarBusqueda(): void {
    this.nombre.reset();
    this.resultadoNombre.set(null);
    this.errorBusqueda.set('');
  }
}
