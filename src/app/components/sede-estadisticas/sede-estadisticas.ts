import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import { BranchService } from '../../services/branch.service';
import { CompanyService } from '../../services/company.service';
import { IdiomaService } from '../../services/idioma.service';
import { TraducirPipe } from '../../pipes/traducir.pipe';
import { Company } from '../../models/company';
import { ConsumoSede, EstadoEquiposArea, EstructuraSede, PotenciaSede } from '../../models/estadisticas';

const VERDE = '#17705b';
const VERDE_CLARO = '#8fc1b0';
const AMBAR = '#f2b53c';
const GRIS = '#c9c1ae';
const FUENTE_CIFRAS = { family: 'IBM Plex Mono', size: 11 };

const EJES_VERTICALES: ChartConfiguration<'bar'>['options'] = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { position: 'top', align: 'start', labels: { boxWidth: 12, color: '#0e2a2b' } } },
  scales: {
    x: { grid: { display: false }, border: { color: '#c9c1ae' }, ticks: { color: '#0e2a2b', font: { size: 12 } } },
    y: { beginAtZero: true, border: { display: false }, grid: { color: '#ece6d8' }, ticks: { color: '#5f7a72', font: FUENTE_CIFRAS, precision: 0 } }
  }
};

@Component({
  selector: 'app-sede-estadisticas',
  imports: [BaseChartDirective, DecimalPipe, MatFormFieldModule, MatSelectModule, MatTableModule, TraducirPipe],
  templateUrl: './sede-estadisticas.html',
  styleUrl: './sede-estadisticas.css'
})
export class SedeEstadisticas implements OnInit {
  private branchService = inject(BranchService);
  private companyService = inject(CompanyService);
  private idiomaService = inject(IdiomaService);

  cargando = signal(true);
  error = signal('');
  estructura = signal<EstructuraSede[]>([]);
  estados = signal<EstadoEquiposArea[]>([]);
  potencias = signal<PotenciaSede[]>([]);
  empresas = signal<Company[]>([]);

  sedeFiltro = signal(0);
  idEmpresa = signal(0);
  consumos = signal<ConsumoSede[]>([]);
  cargandoConsumo = signal(false);
  errorConsumo = signal('');

  columnasConsumo = ['sede', 'registros', 'kwh', 'costo'];

  sedesConAreas = computed(() => {
    const mapa = new Map<number, string>();
    this.estados().forEach(fila => mapa.set(fila.idBranch, fila.nameBranch));
    return [...mapa.entries()].map(([idBranch, nameBranch]) => ({ idBranch, nameBranch }));
  });

  estadosFiltrados = computed(() => {
    const filtro = this.sedeFiltro();
    return this.estados().filter(fila => filtro === 0 || fila.idBranch === filtro);
  });

  totalConsumo = computed(() => this.consumos().reduce((suma, fila) => suma + fila.totalKwh, 0));
  totalCosto = computed(() => this.consumos().reduce((suma, fila) => suma + fila.totalCost, 0));

  graficoEstructura = computed<ChartConfiguration<'bar'>['data']>(() => {
    this.idiomaService.idioma();
    const datos = this.estructura();
    return {
      labels: datos.map(dato => dato.nameBranch),
      datasets: [
        { label: this.idiomaService.t('Áreas'), data: datos.map(dato => dato.totalDepartments), backgroundColor: VERDE, maxBarThickness: 28 },
        { label: this.idiomaService.t('Equipos'), data: datos.map(dato => dato.totalEquipments), backgroundColor: VERDE_CLARO, maxBarThickness: 28 }
      ]
    };
  });

  graficoEstados = computed<ChartConfiguration<'bar'>['data']>(() => {
    this.idiomaService.idioma();
    const datos = this.estadosFiltrados();
    const variasSedes = this.sedeFiltro() === 0;
    return {
      labels: datos.map(dato => variasSedes ? `${dato.nameDepartment} · ${dato.nameBranch}` : dato.nameDepartment),
      datasets: [
        { label: this.idiomaService.t('Activos'), data: datos.map(dato => dato.activeEquipments), backgroundColor: VERDE, maxBarThickness: 26 },
        { label: this.idiomaService.t('Inactivos'), data: datos.map(dato => dato.inactiveEquipments), backgroundColor: GRIS, maxBarThickness: 26 }
      ]
    };
  });

  graficoConsumo = computed<ChartConfiguration<'bar'>['data']>(() => {
    const datos = this.consumos();
    const mayor = Math.max(0, ...datos.map(dato => dato.totalKwh));
    return {
      labels: datos.map(dato => dato.nameBranch),
      datasets: [{
        label: 'kWh',
        data: datos.map(dato => Math.round(dato.totalKwh * 100) / 100),
        backgroundColor: datos.map(dato => dato.totalKwh === mayor && mayor > 0 ? AMBAR : VERDE),
        maxBarThickness: 40
      }]
    };
  });

  graficoPotencia = computed<ChartConfiguration<'bar'>['data']>(() => {
    const datos = [...this.potencias()].sort((a, b) => b.totalWatts - a.totalWatts);
    return {
      labels: datos.map(dato => dato.nameBranch),
      datasets: [{
        label: 'kW',
        data: datos.map(dato => Math.round(dato.totalWatts / 10) / 100),
        backgroundColor: datos.map((_, indice) => indice === 0 ? AMBAR : VERDE),
        maxBarThickness: 36
      }]
    };
  });

  opcionesEstructura = EJES_VERTICALES;

  opcionesEstados: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: { legend: { position: 'top', align: 'start', labels: { boxWidth: 12, color: '#0e2a2b' } } },
    scales: {
      x: { stacked: true, beginAtZero: true, border: { display: false }, grid: { color: '#ece6d8' }, ticks: { color: '#5f7a72', font: FUENTE_CIFRAS, precision: 0 } },
      y: { stacked: true, grid: { display: false }, border: { color: '#c9c1ae' }, ticks: { color: '#0e2a2b', font: { size: 12 } } }
    }
  };

  opcionesConsumo: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: contexto => `${contexto.parsed.y} kWh` } }
    },
    scales: {
      x: { grid: { display: false }, border: { color: '#c9c1ae' }, ticks: { color: '#0e2a2b', font: { size: 12 } } },
      y: { beginAtZero: true, border: { display: false }, grid: { color: '#ece6d8' }, ticks: { color: '#5f7a72', font: FUENTE_CIFRAS } }
    }
  };

  opcionesPotencia: ChartConfiguration<'bar'>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: contexto => {
            const sede = [...this.potencias()].sort((a, b) => b.totalWatts - a.totalWatts)[contexto.dataIndex];
            return `${contexto.parsed.x} kW · ${this.idiomaService.t('{0} equipos', [sede?.totalEquipments ?? 0])}`;
          }
        }
      }
    },
    scales: {
      x: { beginAtZero: true, border: { display: false }, grid: { color: '#ece6d8' }, ticks: { color: '#5f7a72', font: FUENTE_CIFRAS } },
      y: { grid: { display: false }, border: { color: '#c9c1ae' }, ticks: { color: '#0e2a2b', font: { size: 12 } } }
    }
  };

  altoEstados = computed(() => Math.max(180, this.estadosFiltrados().length * 34 + 60));
  altoPotencia = computed(() => Math.max(160, this.potencias().length * 40 + 40));

  ngOnInit(): void {
    forkJoin({
      estructura: this.branchService.estructura(),
      estados: this.branchService.estadoEquiposPorArea(),
      potencias: this.branchService.potenciaInstalada(),
      empresas: this.companyService.listar()
    }).subscribe({
      next: ({ estructura, estados, potencias, empresas }) => {
        this.estructura.set(estructura);
        this.estados.set(estados);
        this.potencias.set(potencias);
        this.empresas.set(empresas);
        this.cargando.set(false);
        if (empresas.length > 0) {
          this.elegirEmpresa(empresas[0].idCompany);
        }
      },
      error: () => {
        this.error.set('No se pudieron cargar las estadísticas de sedes.');
        this.cargando.set(false);
      }
    });
  }

  elegirEmpresa(idCompany: number): void {
    this.idEmpresa.set(idCompany);
    this.cargandoConsumo.set(true);
    this.errorConsumo.set('');
    this.branchService.consumoPorSede(idCompany).subscribe({
      next: datos => {
        this.consumos.set(datos);
        this.cargandoConsumo.set(false);
      },
      error: () => {
        this.consumos.set([]);
        this.errorConsumo.set('No se pudo cargar el consumo de las sedes.');
        this.cargandoConsumo.set(false);
      }
    });
  }
}
