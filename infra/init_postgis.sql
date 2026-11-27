-- Safir Transport — PostgreSQL + PostGIS Schema (SAP BTP Kyma Runtime)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE logistics_vector AS ENUM ('FRET_SEC', 'HYDROCARBURES', 'CONTENEURS');
CREATE TYPE mission_status AS ENUM ('DRAFT', 'PUBLISHED', 'MATCHED', 'IN_TRANSIT', 'DELIVERED', 'EIR_PENDING', 'CLOSED_SAP');

-- Corridors géospatiaux (Hub Bamako <-> Ports Ouest-Africains)
CREATE TABLE corridors (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    origin_port VARCHAR(80) NOT NULL,
    destination_hub VARCHAR(80) NOT NULL DEFAULT 'Bamako',
    distance_km NUMERIC(8,2) NOT NULL,
    estimated_days INTEGER NOT NULL,
    border_post VARCHAR(100) NOT NULL,
    route_geom GEOMETRY(LINESTRING, 4326),
    customs_geofence GEOMETRY(POLYGON, 4326),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_corridors_route_geom ON corridors USING GIST (route_geom);
CREATE INDEX idx_corridors_customs_geofence ON corridors USING GIST (customs_geofence);

-- Flotte & Conformité HSE
CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plate_number VARCHAR(30) UNIQUE NOT NULL,
    carrier_name VARCHAR(120) NOT NULL,
    vector logistics_vector NOT NULL,
    capacity_tons NUMERIC(6,2),
    capacity_liters INTEGER,
    compartments JSONB DEFAULT '[]'::jsonb,
    axle_count INTEGER DEFAULT 6,
    max_gvw_tons NUMERIC(6,2) DEFAULT 51.0,
    has_genset BOOLEAN DEFAULT FALSE,
    hse_certificates JSONB DEFAULT '[]'::jsonb,
    last_position GEOMETRY(POINT, 4326),
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_vehicles_last_position ON vehicles USING GIST (last_position);

-- Missions / Ordres de Transport Multi-Vectoriels
CREATE TABLE missions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reference VARCHAR(40) UNIQUE NOT NULL,
    vector logistics_vector NOT NULL,
    shipper_name VARCHAR(120) NOT NULL,
    corridor_code VARCHAR(20) REFERENCES corridors(code),
    vehicle_id UUID REFERENCES vehicles(id),
    status mission_status NOT NULL DEFAULT 'PUBLISHED',
    initial_document_ref VARCHAR(80),
    payload JSONB NOT NULL,
    milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
    pricing JSONB NOT NULL,
    sap_erp JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Journal Événements SAP Event Mesh / S/4HANA / B1 Service Layer
CREATE TABLE sap_event_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(80) NOT NULL,
    mission_id UUID REFERENCES missions(id),
    sap_document_number VARCHAR(50),
    payload JSONB NOT NULL,
    status VARCHAR(30) DEFAULT 'SYNCED',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
