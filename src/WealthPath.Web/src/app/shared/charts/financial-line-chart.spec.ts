import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  beforeEach,
  describe,
  expect,
  it
} from 'vitest';

import {
  FinancialChartPoint,
  FinancialChartSeries,
  FinancialLineChart
} from './financial-line-chart';

describe('FinancialLineChart', () => {
  let fixture: ComponentFixture<FinancialLineChart>;

  let component: FinancialLineChart;

  const series: FinancialChartSeries[] = [
    {
      label: 'First retirement strategy',
      color: '#2563eb'
    },
    {
      label: 'Second retirement strategy',
      color: '#0d9488',
      dashArray: '8 6'
    }
  ];

  const points: FinancialChartPoint[] = [
    {
      age: 25,
      values: [100, null]
    },
    {
      age: 26,
      values: [0, 300]
    },
    {
      age: 27,
      values: [null, 400]
    },
    {
      age: 28,
      values: [500, null]
    }
  ];

  /**
   * Configures lower and upper financial boundaries
   * with an intentional gap in their annual data.
   */
  function configureUncertaintyBand(): void {
    fixture.componentRef.setInput(
      'series',
      [
        {
          ...series[0],
          bandToLabel: series[1].label,
          bandColor: '#2563eb'
        },
        series[1]
      ]
    );

    fixture.componentRef.setInput(
      'points',
      [
        {
          age: 25,
          values: [100, 200]
        },
        {
          age: 26,
          values: [110, 220]
        },
        {
          age: 27,
          values: [null, 240]
        },
        {
          age: 28,
          values: [130, 260]
        },
        {
          age: 29,
          values: [140, 280]
        }
      ]
    );
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FinancialLineChart]
    }).compileComponents();

    fixture = TestBed.createComponent(
      FinancialLineChart
    );

    fixture.componentRef.setInput(
      'points',
      points
    );

    fixture.componentRef.setInput(
      'series',
      series
    );

    component = fixture.componentInstance;
  });

  /**
   * Verifies that independent financial line segments
   * do not connect across unavailable balances.
   */
  it('does not connect lines across missing data', () => {
    const geometry = component.seriesGeometry();

    expect(geometry[0].segments.length)
      .toBe(2);

    expect(geometry[1].segments.length)
      .toBe(1);

    expect(geometry[0].segments[0].endpoint.x)
      .toBe(component.getX(1));

    expect(geometry[0].segments[1].endpoint.x)
      .toBe(component.getX(3));

    expect(geometry[1].segments[0].endpoint.x)
      .toBe(component.getX(2));
  });

  /**
   * Verifies that zero balances remain valid
   * financial values rather than missing data.
   */
  it('distinguishes zero balances from missing values', () => {
    expect(component.valueAt(points[1], 0))
      .toBe(0);

    expect(component.valueAt(points[2], 0))
      .toBeNull();

    expect(component.valueAt(points[0], 1))
      .toBeNull();

    expect(component.getY(0))
      .toBe(270);
  });

  /**
   * Verifies that the currency axis scales
   * correctly using available financial balances.
   */
  it('scales the currency axis using available values', () => {
    expect(component.axisMaximum())
      .toBeGreaterThanOrEqual(500);

    expect(component.yTicks().length)
      .toBe(5);

    expect(component.yTicks()[0])
      .toBe(0);

    expect(component.yTicks()[4])
      .toBe(component.axisMaximum());
  });

  /**
   * Verifies that the selected age displays
   * unavailable balances without substituting zero.
   */
  it('displays unavailable balances at the selected age', () => {
    component.selectedIndex.set(3);

    fixture.detectChanges();

    expect(component.selectedPoint()?.age)
      .toBe(28);

    expect(component.selectedAgeText())
      .toBe('Age 28');

    expect(component.selectedPoint()?.values)
      .toEqual([500, null]);

    expect(fixture.nativeElement.textContent)
      .toContain('Outside projection period');

    component.selectedIndex.set(1);

    fixture.detectChanges();

    expect(component.selectedAgeText())
      .toBe('Age 26');

    expect(component.selectedPoint()?.values)
      .toEqual([0, 300]);

    expect(fixture.nativeElement.textContent)
      .not.toContain('Outside projection period');
  });

  /**
   * Verifies that hiding a financial series
   * removes its geometry and recalculates axis scaling.
   */
  it('toggles series visibility and recalculates scaling', () => {
    const originalMaximum =
      component.axisMaximum();

    component.toggleSeries(
      series[0].label
    );

    expect(
      component.isVisible(series[0].label)
    ).toBe(false);

    expect(component.visibleSeries().length)
      .toBe(1);

    expect(component.visibleSeries()[0].index)
      .toBe(1);

    expect(component.seriesGeometry().length)
      .toBe(1);

    expect(component.axisMaximum())
      .toBeLessThan(originalMaximum);

    component.toggleSeries(
      series[0].label
    );

    expect(
      component.isVisible(series[0].label)
    ).toBe(true);

    expect(component.visibleSeries().length)
      .toBe(2);

    expect(component.axisMaximum())
      .toBe(originalMaximum);
  });

  /**
   * Verifies that interactive legend controls
   * cannot hide every financial data series.
   */
  it('keeps at least one financial series visible', () => {
    component.toggleSeries(
      series[0].label
    );

    component.toggleSeries(
      series[1].label
    );

    expect(component.visibleSeries().length)
      .toBe(1);

    expect(
      component.isVisible(series[1].label)
    ).toBe(true);
  });

  /**
   * Verifies temporary age previews, restoration
   * of committed selections, and direct age selection.
   */
  it('previews and commits ages independently', () => {
    component.selectIndex(3);

    expect(component.committedIndex())
      .toBe(3);

    expect(component.selectedPoint()?.age)
      .toBe(28);

    component.previewAtX(
      component.getX(1)
    );

    expect(component.hoveredIndex())
      .toBe(1);

    expect(component.selectedPoint()?.age)
      .toBe(26);

    expect(component.committedIndex())
      .toBe(3);

    component.clearPreview();

    expect(component.hoveredIndex())
      .toBeNull();

    expect(component.selectedPoint()?.age)
      .toBe(28);

    component.selectAtX(
      component.getX(2)
    );

    expect(component.committedIndex())
      .toBe(2);

    expect(component.selectedPoint()?.age)
      .toBe(27);

    expect(component.selectedAgeText())
      .toBe('Age 27');
  });

  /**
   * Verifies that uncertainty shading is separated
   * when either boundary contains missing financial data.
   */
  it('creates uncertainty bands without connecting missing values', () => {
    configureUncertaintyBand();

    const bands =
      component.uncertaintyBands();

    expect(bands.length)
      .toBe(1);

    expect(bands[0].color)
      .toBe('#2563eb');

    expect(bands[0].polygons.length)
      .toBe(2);

    expect(
      bands[0].polygons[0].split(' ').length
    ).toBe(4);

    expect(
      bands[0].polygons[1].split(' ').length
    ).toBe(4);
  });

  /**
   * Verifies that uncertainty shading is hidden
   * when either of its boundary series is hidden.
   */
  it('hides uncertainty shading when a boundary is hidden', () => {
    configureUncertaintyBand();

    expect(component.uncertaintyBands().length)
      .toBe(1);

    component.toggleSeries(
      series[1].label
    );

    expect(component.uncertaintyBands())
      .toEqual([]);

    component.toggleSeries(
      series[1].label
    );

    expect(component.uncertaintyBands().length)
      .toBe(1);

    component.toggleSeries(
      series[0].label
    );

    expect(component.uncertaintyBands())
      .toEqual([]);
  });

  /**
   * Verifies that SVG exporting produces a standalone
   * chart image with the currently visible legend.
   */
  it('exports the visible chart as a standalone SVG image', () => {
    component.toggleSeries(
      series[0].label
    );

    fixture.detectChanges();

    const svg =
      fixture.nativeElement.querySelector(
        'svg.plot'
      ) as SVGSVGElement;

    expect(svg)
      .not.toBeNull();

    const source =
      component.createSvgExport(svg);

    const document = new DOMParser()
      .parseFromString(
        source,
        'image/svg+xml'
      );

    expect(
      document.querySelector('parsererror')
    ).toBeNull();

    expect(
      document.documentElement.localName
    ).toBe('svg');

    expect(
      document.documentElement.getAttribute('width')
    ).toBe('800');

    expect(
      document.documentElement.namespaceURI
    ).toBe('http://www.w3.org/2000/svg');

    expect(
      document.querySelectorAll('polyline').length
    ).toBe(1);

    expect(
      document.documentElement.textContent
    ).toContain(series[1].label);

    expect(
      document.documentElement.textContent
    ).not.toContain(series[0].label);
  });
});