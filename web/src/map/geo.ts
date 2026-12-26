import departmentsGeo from '../../../data/geo/departments.geojson?url';
import outsideGeo from '../../../data/geo/outside.geojson?url';
import currentGeo from '../../../data/geo/regions-current.geojson?url';
import legacyGeo from '../../../data/geo/regions-legacy.geojson?url';

const GEO = { departments: departmentsGeo, 'regions-current': currentGeo, 'regions-legacy': legacyGeo, outside: outsideGeo };
export const geoUrl = (layer: keyof typeof GEO): string => new URL(GEO[layer], window.location.href).href;
