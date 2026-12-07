import { CurrencyPipe } from '@angular/common';

import {
  Component,
  computed,
  input,
  signal
} from '@angular/core';

/**
 * Defines the appearance and optional uncertainty
 * shading of a financial data series.
 */
export interface FinancialChartSeries {
  label: string;
  color: string;
  dashArray?: string;
  strokeWidth?: number;
  bandToLabel?: string;
  bandColor?: string;
}

/**
 * Represents financial balances at a specific age.
 * Null indicates an unavailable financial value.
 */
export interface FinancialChartPoint {
  age: number;
  values: readonly (number | null)[];
}

interface ChartCoordinate {
  x: number;
  y: number;
}

interface ChartSegment {
  points: string;
  endpoint: ChartCoordinate;
}

interface ChartBand {
  label: string;
  color: string;
  polygons: string[];
}

/**
 * Renders interactive financial time series with
 * independent projection periods, uncertainty bands,
 * accessible controls, and SVG image exporting.
 */
@Component({
  selector: 'app-financial-line-chart',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    @if (points().length > 0) {
      <div class="chart-container">
        <div class="chart-toolbar">
          <span class="chart-hint">
            Hover to explore. Click to select an age.
          </span>

          <button
            type="button"
            class="export-button"
            (click)="downloadSvg(plot)"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4"
              />
            </svg>

            Export chart
          </button>
        </div>

        @if (exportError()) {
          <p class="export-error" role="alert">
            {{ exportError() }}
          </p>
        }

        <div class="plot-container">
          <svg
            #plot
            class="plot"
            viewBox="0 0 800 320"
            role="img"
            aria-label="Financial balances by age"
            (pointermove)="onPointerMove($event)"
            (pointerleave)="clearPreview()"
            (click)="onChartClick($event)"
          >
            <title>Financial balances by age</title>

            <desc>
              Financial projections with interactive annual
              balances and independently visible series.
              Use the age slider for keyboard navigation.
            </desc>

            @for (tick of yTicks(); track tick) {
              <line
                x1="80"
                x2="780"
                [attr.y1]="getY(tick)"
                [attr.y2]="getY(tick)"
                stroke="#dce3ed"
              />

              <text
                x="70"
                [attr.y]="getY(tick) + 4"
                text-anchor="end"
                font-size="12"
                fill="#64748b"
              >
                {{ formatAxis(tick) }}
              </text>
            }

            @for (index of xTicks(); track index) {
              <text
                [attr.x]="getX(index)"
                y="298"
                text-anchor="middle"
                font-size="12"
                fill="#64748b"
              >
                {{ points()[index].age }}
              </text>
            }

            <line
              x1="80"
              x2="780"
              y1="270"
              y2="270"
              stroke="#94a3b8"
            />

            <line
              x1="80"
              x2="80"
              y1="20"
              y2="270"
              stroke="#94a3b8"
            />

            @for (band of uncertaintyBands(); track band.label) {
              @for (polygon of band.polygons; track $index) {
                <polygon
                  [attr.points]="polygon"
                  [attr.fill]="band.color"
                  fill-opacity="0.14"
                />
              }
            }

            @for (item of seriesGeometry(); track item.label) {
              @for (segment of item.segments; track $index) {
                <polyline
                  [attr.points]="segment.points"
                  [attr.stroke]="item.color"
                  [attr.stroke-dasharray]="item.dashArray || null"
                  [attr.stroke-width]="item.strokeWidth ?? 3"
                  stroke-linejoin="round"
                  stroke-linecap="round"
                  fill="none"
                />

                <circle
                  [attr.cx]="segment.endpoint.x"
                  [attr.cy]="segment.endpoint.y"
                  [attr.fill]="item.color"
                  r="4.5"
                  stroke="white"
                  stroke-width="1.5"
                />
              }
            }

            @if (selectedPoint(); as selected) {
              <line
                [attr.x1]="getX(activeIndex())"
                [attr.x2]="getX(activeIndex())"
                y1="20"
                y2="270"
                stroke="#64748b"
                stroke-dasharray="5 5"
              />

              @for (item of visibleSeries(); track item.label) {
                @let value = valueAt(selected, item.index);

                @if (value !== null) {
                  <circle
                    [attr.cx]="getX(activeIndex())"
                    [attr.cy]="getY(value)"
                    r="5"
                    [attr.fill]="item.color"
                    stroke="white"
                    stroke-width="2"
                  />
                }
              }
            }
          </svg>

          @if (hoveredIndex() !== null) {
            @if (selectedPoint(); as hovered) {
              <div
                class="hover-tooltip"
                [class.tooltip-left]="
                  getX(activeIndex()) > 430
                "
                aria-hidden="true"
              >
                <strong>Age {{ hovered.age }}</strong>

                @for (item of visibleSeries(); track item.label) {
                  @let value = valueAt(hovered, item.index);

                  <div class="tooltip-row">
                    <span
                      class="tooltip-marker"
                      [style.background-color]="item.color"
                    ></span>

                    <span class="tooltip-label">
                      {{ item.label }}
                    </span>

                    <strong>
                      {{
                        value === null
                          ? 'Unavailable'
                          : (value | currency:'USD')
                      }}
                    </strong>
                  </div>
                }
              </div>
            }
          }
        </div>

        <div
          class="legend"
          aria-label="Financial chart series"
        >
          @for (item of series(); track item.label) {
            <button
              type="button"
              class="legend-button"
              [class.hidden-series]="!isVisible(item.label)"
              [attr.aria-pressed]="isVisible(item.label)"
              [disabled]="
                isVisible(item.label) &&
                visibleSeries().length === 1
              "
              (click)="toggleSeries(item.label)"
            >
              <svg
                class="legend-swatch"
                viewBox="0 0 36 12"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  x2="36"
                  y1="6"
                  y2="6"
                  [attr.stroke]="item.color"
                  [attr.stroke-dasharray]="item.dashArray || null"
                  [attr.stroke-width]="item.strokeWidth ?? 3"
                />
              </svg>

              {{ item.label }}
            </button>
          }
        </div>

        @for (band of uncertaintyBands(); track band.label) {
          <div class="band-legend">
            <span
              class="band-swatch"
              [style.background-color]="band.color"
            ></span>

            {{ band.label }}
          </div>
        }

        <label class="year-selector">
          <span>Explore annual results</span>

          <input
            #yearSlider
            type="range"
            min="0"
            [max]="points().length - 1"
            [value]="committedIndex()"
            [disabled]="points().length <= 1"
            (input)="selectIndex(yearSlider.valueAsNumber)"
            [attr.aria-valuetext]="selectedAgeText()"
          />
        </label>

        @if (selectedPoint(); as selected) {
          <div class="selected-year">
            <strong>Age {{ selected.age }}</strong>

            @for (item of visibleSeries(); track item.label) {
              @let value = valueAt(selected, item.index);

              <div class="selected-value">
                <span>{{ item.label }}</span>

                @if (value !== null) {
                  <strong [style.color]="item.color">
                    {{ value | currency:'USD' }}
                  </strong>
                } @else {
                  <span class="unavailable-value">
                    Outside projection period
                  </span>
                }
              </div>
            }
          </div>
        }
      </div>
    } @else {
      <p class="empty-state">
        No financial chart data is available.
      </p>
    }
  `,
  styles: [`
    :host {
      display: block;
      min-width: 0;
    }

    .chart-container,
    .plot-container {
      width: 100%;
    }

    .chart-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      margin: 18px 0;
    }

    .chart-hint {
      color: var(--muted);
      font-size: 12px;
    }

    .export-button {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 9px 12px;
      border: 1px solid var(--border);
      border-radius: 7px;
      background: white;
      color: var(--text);
      font-size: 12px;
      font-weight: 600;
    }

    .export-button:hover {
      border-color: var(--primary);
      color: var(--primary);
    }

    .export-button svg {
      width: 17px;
      height: 17px;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .export-error {
      color: var(--danger);
      font-size: 13px;
    }

    .plot-container {
      position: relative;
    }

    .plot {
      display: block;
      width: 100%;
      height: auto;
      max-height: 420px;
      cursor: crosshair;
      font-family: inherit;
    }

    .hover-tooltip {
      position: absolute;
      top: 12px;
      right: 12px;
      z-index: 2;
      max-width: calc(100% - 24px);
      padding: 14px;
      border: 1px solid #dce3ed;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.98);
      color: #17263c;
      box-shadow: 0 5px 18px rgba(16, 33, 57, 0.12);
      font-size: 12px;
      pointer-events: none;
    }

    .hover-tooltip.tooltip-left {
      right: auto;
      left: 12px;
    }

    .tooltip-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 10px;
    }

    .tooltip-marker {
      width: 8px;
      height: 8px;
      flex-shrink: 0;
      border-radius: 50%;
    }

    .tooltip-label {
      color: #64748b;
      overflow-wrap: anywhere;
    }

    .tooltip-row strong {
      margin-left: auto;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .legend {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      margin: 12px 0 20px;
    }

    .legend-button {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border: 1px solid var(--border);
      border-radius: 6px;
      background: white;
      color: var(--text);
      font-size: 12px;
    }

    .legend-button:not(:disabled):hover {
      border-color: var(--primary);
      background: #f7f9fc;
    }

    .legend-button:disabled {
      opacity: 1;
      cursor: default;
    }

    .legend-button.hidden-series {
      opacity: 0.5;
      text-decoration: line-through;
      background: #f3f6fb;
    }

    .legend-swatch {
      width: 36px;
      height: 12px;
      flex-shrink: 0;
    }

    .band-legend {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 18px;
      color: var(--muted);
      font-size: 12px;
    }

    .band-swatch {
      width: 20px;
      height: 12px;
      border-radius: 3px;
      opacity: 0.2;
    }

    .year-selector {
      display: flex;
      flex-direction: column;
      gap: 12px;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
    }

    input[type="range"] {
      width: 100%;
      accent-color: var(--primary);
      cursor: pointer;
    }

    .selected-year {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 25px;
      margin-top: 18px;
      padding: 18px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #f7f9fc;
    }

    .selected-value {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .selected-value span {
      color: var(--muted);
      font-size: 12px;
    }

    .selected-value strong {
      font-size: 16px;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .selected-value .unavailable-value {
      font-size: 13px;
      font-style: italic;
    }

    .empty-state {
      color: var(--muted);
      text-align: center;
    }

    @media (max-width: 600px) {
      .hover-tooltip {
        display: none;
      }

      .selected-year {
        gap: 16px;
      }

      .selected-value {
        width: 100%;
      }

      .chart-hint {
        font-size: 11px;
      }
    }
  `]
})
export class FinancialLineChart {
  readonly points = input.required<
    readonly FinancialChartPoint[]
  >();

  readonly series = input.required<
    readonly FinancialChartSeries[]
  >();

  readonly selectedIndex = signal<number | null>(null);

  readonly hoveredIndex = signal<number | null>(null);

  readonly exportError = signal('');

  private readonly hiddenLabels = signal<string[]>([]);

  private readonly svgNamespace =
    'http://www.w3.org/2000/svg';

  private readonly currencyFormatter = new Intl.NumberFormat(
    'en-US',
    {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 1
    }
  );

  /**
   * Resolves visible series while retaining their
   * original financial data column indexes.
   */
  readonly visibleSeries = computed(() =>
    this.series()
      .map((item, index) => ({
        ...item,
        index
      }))
      .filter(item =>
        !this.hiddenLabels().includes(item.label)
      )
  );

  /**
   * Calculates a currency-axis boundary using
   * the currently visible financial balances.
   */
  readonly axisMaximum = computed(() => {
    let maximum = 1;

    for (const point of this.points()) {
      for (const item of this.visibleSeries()) {
        const value = this.valueAt(
          point,
          item.index
        );

        if (value !== null) {
          maximum = Math.max(maximum, value);
        }
      }
    }

    const rawStep = maximum / 4;

    const magnitude = Math.pow(
      10,
      Math.floor(Math.log10(rawStep))
    );

    const step =
      Math.ceil(rawStep / magnitude) * magnitude;

    return step * 4;
  });

  /**
   * Generates evenly spaced currency-axis labels.
   */
  readonly yTicks = computed(() =>
    Array.from(
      { length: 5 },
      (_, index) => this.axisMaximum() * index / 4
    )
  );

  /**
   * Generates age-axis labels without duplicates.
   */
  readonly xTicks = computed(() => {
    const lastIndex = this.points().length - 1;

    if (lastIndex < 0) {
      return [];
    }

    return Array.from(
      new Set(
        Array.from(
          { length: 6 },
          (_, index) =>
            Math.round(lastIndex * index / 5)
        )
      )
    );
  });

  /**
   * Resolves the selected year independently
   * of temporary mouse-hover interaction.
   */
  readonly committedIndex = computed(() => {
    const lastIndex = this.points().length - 1;

    return Math.max(
      0,
      Math.min(
        this.selectedIndex() ?? lastIndex,
        lastIndex
      )
    );
  });

  /**
   * Temporarily prioritizes a hovered age while
   * preserving the committed age selection.
   */
  readonly activeIndex = computed(() =>
    this.hoveredIndex() ?? this.committedIndex()
  );

  readonly selectedPoint = computed(() =>
    this.points().at(this.activeIndex()) ?? null
  );

  readonly selectedAgeText = computed(() => {
    const point = this.points().at(
      this.committedIndex()
    );

    return point
      ? `Age ${point.age}`
      : 'No age selected';
  });

  /**
   * Builds independent financial line segments
   * without connecting across missing values.
   */
  readonly seriesGeometry = computed(() =>
    this.visibleSeries().map(item => {
      const segments: ChartSegment[] = [];

      let coordinates: string[] = [];

      let endpoint: ChartCoordinate | null = null;

      const finishSegment = (): void => {
        if (endpoint !== null) {
          segments.push({
            points: coordinates.join(' '),
            endpoint
          });
        }

        coordinates = [];
        endpoint = null;
      };

      this.points().forEach((point, index) => {
        const value = this.valueAt(
          point,
          item.index
        );

        if (value === null) {
          finishSegment();
          return;
        }

        const x = this.getX(index);

        const y = this.getY(value);

        coordinates.push(`${x},${y}`);

        endpoint = { x, y };
      });

      finishSegment();

      return {
        ...item,
        segments
      };
    })
  );

  /**
   * Builds shaded regions between configured lower
   * and upper financial series.
   *
   * Missing data separates polygons, and shading is
   * omitted when either boundary series is hidden.
   */
  readonly uncertaintyBands = computed<ChartBand[]>(() => {
    const visible = this.visibleSeries();

    const bands: ChartBand[] = [];

    for (const lower of visible) {
      if (!lower.bandToLabel) {
        continue;
      }

      const upper = visible.find(
        item => item.label === lower.bandToLabel
      );

      if (!upper) {
        continue;
      }

      const polygons: string[] = [];

      let upperCoordinates: string[] = [];

      let lowerCoordinates: string[] = [];

      const finishPolygon = (): void => {
        if (upperCoordinates.length >= 2) {
          polygons.push(
            [
              ...upperCoordinates,
              ...lowerCoordinates.slice().reverse()
            ].join(' ')
          );
        }

        upperCoordinates = [];
        lowerCoordinates = [];
      };

      this.points().forEach((point, index) => {
        const lowerValue = this.valueAt(
          point,
          lower.index
        );

        const upperValue = this.valueAt(
          point,
          upper.index
        );

        if (
          lowerValue === null ||
          upperValue === null
        ) {
          finishPolygon();
          return;
        }

        const x = this.getX(index);

        const top = Math.max(
          lowerValue,
          upperValue
        );

        const bottom = Math.min(
          lowerValue,
          upperValue
        );

        upperCoordinates.push(
          `${x},${this.getY(top)}`
        );

        lowerCoordinates.push(
          `${x},${this.getY(bottom)}`
        );
      });

      finishPolygon();

      if (polygons.length > 0) {
        bands.push({
          label:
            `${lower.label}–${upper.label} uncertainty band`,
          color: lower.bandColor ?? lower.color,
          polygons
        });
      }
    }

    return bands;
  });

  /**
   * Returns whether a financial series is visible.
   */
  isVisible(label: string): boolean {
    return !this.hiddenLabels().includes(label);
  }

  /**
   * Toggles financial series visibility while
   * keeping at least one series visible.
   */
  toggleSeries(label: string): void {
    if (!this.series().some(item => item.label === label)) {
      return;
    }

    if (this.isVisible(label)) {
      if (this.visibleSeries().length <= 1) {
        return;
      }

      this.hiddenLabels.update(labels => [
        ...labels,
        label
      ]);
    } else {
      this.hiddenLabels.update(labels =>
        labels.filter(item => item !== label)
      );
    }

    this.clearPreview();
  }

  /**
   * Returns a valid financial balance or null
   * when a series has no available data.
   */
  valueAt(
    point: FinancialChartPoint,
    seriesIndex: number
  ): number | null {
    const value = point.values[seriesIndex] ?? null;

    return value !== null && Number.isFinite(value)
      ? value
      : null;
  }

  /**
   * Converts an actual projection age into
   * a horizontal SVG coordinate.
   */
  getX(index: number): number {
    const points = this.points();

    if (points.length <= 1) {
      return 430;
    }

    const firstAge = points[0].age;

    const lastAge = points[points.length - 1].age;

    const ageRange = Math.max(
      1,
      lastAge - firstAge
    );

    return 80 +
      (points[index].age - firstAge) /
      ageRange * 700;
  }

  /**
   * Converts a nonnegative financial balance
   * into a vertical SVG coordinate.
   */
  getY(value: number): number {
    return 270 -
      value / this.axisMaximum() * 250;
  }

  /**
   * Finds the available projection age closest
   * to a horizontal chart coordinate.
   */
  nearestIndex(x: number): number | null {
    if (
      this.points().length === 0 ||
      !Number.isFinite(x)
    ) {
      return null;
    }

    let nearest = 0;

    let minimumDistance = Infinity;

    this.points().forEach((_, index) => {
      const distance = Math.abs(
        this.getX(index) - x
      );

      if (distance < minimumDistance) {
        nearest = index;
        minimumDistance = distance;
      }
    });

    return nearest;
  }

  /**
   * Commits a valid annual projection selection.
   */
  selectIndex(index: number): void {
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= this.points().length
    ) {
      return;
    }

    this.selectedIndex.set(index);

    this.clearPreview();
  }

  /**
   * Previews an annual projection without
   * replacing the committed age selection.
   */
  previewAtX(x: number): void {
    this.hoveredIndex.set(
      this.nearestIndex(x)
    );
  }

  /**
   * Commits the projection age closest to
   * the supplied horizontal chart coordinate.
   */
  selectAtX(x: number): void {
    const index = this.nearestIndex(x);

    if (index !== null) {
      this.selectIndex(index);
    }
  }

  /**
   * Restores the committed selection after
   * temporary hover interaction ends.
   */
  clearPreview(): void {
    this.hoveredIndex.set(null);
  }

  /**
   * Updates temporary financial previews
   * during mouse or pen movement.
   */
  onPointerMove(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      return;
    }

    const position = this.getPointerPosition(event);

    if (
      !position ||
      !this.isInsidePlot(position)
    ) {
      this.clearPreview();
      return;
    }

    this.previewAtX(position.x);
  }

  /**
   * Selects an annual projection when the
   * chart is clicked or tapped.
   */
  onChartClick(event: MouseEvent): void {
    const position = this.getPointerPosition(event);

    if (
      position &&
      this.isInsidePlot(position)
    ) {
      this.selectAtX(position.x);
    }
  }

  /**
   * Converts browser pointer coordinates into
   * SVG coordinates, accounting for responsive sizing.
   */
  private getPointerPosition(
    event: MouseEvent
  ): ChartCoordinate | null {
    const svg =
      event.currentTarget as SVGSVGElement | null;

    if (!svg) {
      return null;
    }

    const matrix = svg.getScreenCTM();

    if (!matrix) {
      return null;
    }

    const point = svg.createSVGPoint();

    point.x = event.clientX;

    point.y = event.clientY;

    const transformed = point.matrixTransform(
      matrix.inverse()
    );

    return {
      x: transformed.x,
      y: transformed.y
    };
  }

  /**
   * Determines whether a pointer is inside
   * the financial plotting area.
   */
  private isInsidePlot(
    point: ChartCoordinate
  ): boolean {
    return (
      point.x >= 80 &&
      point.x <= 780 &&
      point.y >= 20 &&
      point.y <= 270
    );
  }

  /**
   * Formats currency-axis labels using
   * compact financial notation.
   */
  formatAxis(value: number): string {
    return this.currencyFormatter.format(value);
  }

  /**
   * Produces a standalone SVG image containing
   * the rendered chart and its visible legend.
   */
  createSvgExport(svg: Element): string {
    const clone = svg.cloneNode(true) as SVGSVGElement;

    const visible = this.visibleSeries();

    const bands = this.uncertaintyBands();

    const legendRows = visible.length + bands.length;

    const height = 334 + legendRows * 26;

    clone.removeAttribute('class');

    clone.setAttribute(
      'viewBox',
      `0 0 800 ${height}`
    );

    clone.setAttribute('width', '800');

    clone.setAttribute(
      'height',
      String(height)
    );

    clone.setAttribute(
      'font-family',
      'Arial, sans-serif'
    );

    const background = document.createElementNS(
      this.svgNamespace,
      'rect'
    );

    background.setAttribute('x', '0');

    background.setAttribute('y', '0');

    background.setAttribute('width', '800');

    background.setAttribute(
      'height',
      String(height)
    );

    background.setAttribute('fill', '#ffffff');

    clone.insertBefore(
      background,
      clone.firstChild
    );

    let row = 0;

    for (const item of visible) {
      const y = 330 + row * 26;

      const line = document.createElementNS(
        this.svgNamespace,
        'line'
      );

      line.setAttribute('x1', '80');

      line.setAttribute('x2', '116');

      line.setAttribute('y1', String(y));

      line.setAttribute('y2', String(y));

      line.setAttribute(
        'stroke',
        item.color
      );

      line.setAttribute(
        'stroke-width',
        String(item.strokeWidth ?? 3)
      );

      if (item.dashArray) {
        line.setAttribute(
          'stroke-dasharray',
          item.dashArray
        );
      }

      clone.appendChild(line);

      this.appendExportLabel(
        clone,
        item.label,
        y
      );

      row++;
    }

    for (const band of bands) {
      const y = 330 + row * 26;

      const marker = document.createElementNS(
        this.svgNamespace,
        'rect'
      );

      marker.setAttribute('x', '80');

      marker.setAttribute(
        'y',
        String(y - 6)
      );

      marker.setAttribute('width', '36');

      marker.setAttribute('height', '12');

      marker.setAttribute('fill', band.color);

      marker.setAttribute('fill-opacity', '0.2');

      clone.appendChild(marker);

      this.appendExportLabel(
        clone,
        band.label,
        y
      );

      row++;
    }

    return new XMLSerializer()
      .serializeToString(clone);
  }

  /**
   * Appends a readable legend label to an
   * exported financial chart.
   */
  private appendExportLabel(
    svg: SVGSVGElement,
    label: string,
    y: number
  ): void {
    const text = document.createElementNS(
      this.svgNamespace,
      'text'
    );

    text.setAttribute('x', '128');

    text.setAttribute(
      'y',
      String(y + 4)
    );

    text.setAttribute('font-size', '12');

    text.setAttribute('fill', '#334155');

    const characters = Array.from(label);

    text.textContent =
      characters.length > 65
        ? characters.slice(0, 62).join('') + '...'
        : label;

    svg.appendChild(text);
  }

  /**
   * Downloads the current financial visualization
   * as a standalone vector image.
   */
  downloadSvg(svg: Element): void {
    this.exportError.set('');

    try {
      const source = this.createSvgExport(svg);

      const blob = new Blob(
        [source],
        {
          type: 'image/svg+xml;charset=utf-8'
        }
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      const date = new Date()
        .toISOString()
        .slice(0, 10);

      link.href = url;

      link.download =
        `wealthpath-financial-chart-${date}.svg`;

      try {
        document.body.appendChild(link);

        link.click();
      } finally {
        link.remove();

        setTimeout(
          () => URL.revokeObjectURL(url),
          1000
        );
      }
    } catch {
      this.exportError.set(
        'Unable to export the financial chart.'
      );
    }
  }
}