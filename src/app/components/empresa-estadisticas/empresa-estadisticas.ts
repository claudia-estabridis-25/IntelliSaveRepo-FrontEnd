import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import { CompanyService } from '../../services/company.service';
import { IdiomaService } from '../../services/idioma.service';
import { TraducirPipe } from '../../pipes/traducir.pipe';
import { ConteoSector, EstructuraEmpresa } from '../../models/estadisticas';

const VERDE = '#17705b';
const AMBAR = '#f2b53c';
const VERDE_CLARO = '#8fc1b0';
const FUENTE_CIFRAS = { family: 'IBM Plex Mono', size: 11 };

@Component({
  selector: 'app-empresa-estadisticas',
  imports: [BaseChartDirective, TraducirPipe],
  templateUrl: './empresa-estadisticas.html',
  styleUrl: './empresa-estadisticas.css'
})
export class EmpresaEstadisticas implements OnInit {
  private companyService = inject(CompanyService);
  private idiomaService = inject(IdiomaService);

  cargando = signal(true);
  error = signal('');
  sectores = signal<ConteoSector[]>([]);
  estructura = signal<EstructuraEmpresa[]>([]);

  sectorMayor = computed(() => {
    const lista = this.sectores();
    return lista.length ? lista.reduce((a, b) => (b.totalCompanies > a.totalCompanies ? b : a)) : null;
  });

  totalSedes = computed(() => this.estructura().reduce((suma, fila) => suma + fila.totalBranches, 0));
  totalAreas = computed(() => this.estructura().reduce((suma, fila) => suma + fila.totalDepartments, 0));

  graficoSectores = computed<ChartConfiguration<'bar'>['data']>(() => {
    this.idiomaService.idioma();
    const datos = [...this.sectores()].sort((a, b) => b.totalCompanies - a.totalCompanies);
    const mayor = this.sectorMayor()?.sectorCompany;
    return {
      labels: datos.map(dato => this.idiomaService.t(dato.sectorCompany)),
      datasets: [{
        label: this.idiomaService.t('Empresas'),
        data: datos.map(dato => dato.totalCompanies),
        backgroundColor: datos.map(dato => dato.sectorCompany === mayor ? AMBAR : VERDE),
        maxBarThickness: 36
      }]
    };
  });

  graficoEstructura = computed<ChartConfiguration<'bar'>['data']>(() => {
    this.idiomaService.idioma();
    const datos = this.estructura();
    return {
      labels: datos.map(dato => dato.formalNameCompany),
      datasets: [
        { label: this.idiomaService.t('Sedes'), data: datos.map(dato => dato.totalBranches), backgroundColor: VERDE, maxBarThickness: 28 },
        { label: this.idiomaService.t('Áreas'), data: datos.map(dato => dato.totalDepartments), backgroundColor: VERDE_CLARO, maxBarThickness: 28 }
      ]
    };
  });

  opcionesSectores: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { beginAtZero: true, border: { display: false }, grid: { color: '#ece6d8' }, ticks: { color: '#5f7a72', font: FUENTE_CIFRAS, precision: 0 } },
      y: { grid: { display: false }, border: { color: '#c9c1ae' }, ticks: { color: '#0e2a2b', font: { size: 12 } } }
    }
  };

  opcionesEstructura: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: { legend: { position: 'top', align: 'start', labels: { boxWidth: 12, color: '#0e2a2b' } } },
    scales: {
      x: { grid: { display: false }, border: { color: '#c9c1ae' }, ticks: { color: '#0e2a2b', font: { size: 12 } } },
      y: { beginAtZero: true, border: { display: false }, grid: { color: '#ece6d8' }, ticks: { color: '#5f7a72', font: FUENTE_CIFRAS, precision: 0 } }
    }
  };

  altoSectores = computed(() => Math.max(160, this.sectores().length * 40 + 40));

  ngOnInit(): void {
    forkJoin({
      sectores: this.companyService.contarPorSector(),
      estructura: this.companyService.estructura()
    }).subscribe({
      next: ({ sectores, estructura }) => {
        this.sectores.set(sectores);
        this.estructura.set(estructura);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las estadísticas de empresas.');
        this.cargando.set(false);
      }
    });
  }
}
