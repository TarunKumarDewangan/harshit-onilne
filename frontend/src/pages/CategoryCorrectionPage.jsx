import { useCallback, useEffect, useRef, useState } from 'react';
import { Container, Card, Form, Row, Col, Button, Table, Badge, Spinner, Alert } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/apiClient';
import { vehicleTypes } from '../constants/vehicleTypes';

const NO_CATEGORY = '__none__';

export default function CategoryCorrectionPage() {
  const [type, setType] = useState('LMV');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [vehicles, setVehicles] = useState([]);
  const [meta, setMeta] = useState(null);
  const [counts, setCounts] = useState([]);
  const [selected, setSelected] = useState([]);
  const [newType, setNewType] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const fetchVehicles = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    setSelected([]);
    try {
      const { data } = await api.get('/corrections/vehicle-categories', {
        params: { type: type || undefined, search: search || undefined, page },
      });
      if (id !== requestId.current) return; // a newer request has replaced this one
      setCounts(data.counts);
      // The last page can become empty after its vehicles are moved to another category
      if (page > data.vehicles.last_page) {
        setPage(data.vehicles.last_page);
        return;
      }
      setVehicles(data.vehicles.data);
      setMeta(data.vehicles);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err?.response?.data?.message || 'Failed to load vehicles.');
      setVehicles([]);
      setMeta(null);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [type, search, page]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const changeCategory = async (ids, target) => {
    if (!ids.length || !target) return;
    setSaving(true);
    try {
      const { data } = await api.patch('/corrections/vehicle-categories', { ids, type: target });
      toast.success(data.message);
      await fetchVehicles();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to change category.');
    } finally {
      setSaving(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const allSelected = vehicles.length > 0 && selected.length === vehicles.length;
  const busy = loading || saving;
  const countOf = (t) => counts.find((c) => c.type === t)?.total ?? 0;
  // Older records may hold a category that is not in the standard list
  const otherTypes = counts.map((c) => c.type).filter((t) => t && !vehicleTypes.includes(t));

  return (
    <Container className="py-4">
      <h3 className="mb-1 fw-bold">Category Correction</h3>
      <p className="text-muted">Search vehicles and move them to the correct category.</p>

      <Card className="shadow-sm border-0 mb-3 bg-light">
        <Card.Body>
          <Form onSubmit={handleSearch}>
            <Row className="g-3 align-items-end">
              <Col md={4}>
                <Form.Group controlId="current-category">
                  <Form.Label className="small text-muted">Current Category</Form.Label>
                  <Form.Select
                    value={type}
                    disabled={saving}
                    onChange={(e) => { setPage(1); setType(e.target.value); }}
                  >
                    <option value="">All Categories</option>
                    {[...vehicleTypes, ...otherTypes].map((t) => (
                      <option key={t} value={t}>{t} ({countOf(t)})</option>
                    ))}
                    <option value={NO_CATEGORY}>No Category ({countOf('')})</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="vehicle-search">
                  <Form.Label className="small text-muted">Search</Form.Label>
                  <Form.Control
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Vehicle no, make & model, owner name or mobile"
                  />
                </Form.Group>
              </Col>
              <Col md={2}>
                <Button type="submit" className="w-100" disabled={busy}>Search</Button>
              </Col>
            </Row>
          </Form>
        </Card.Body>
      </Card>

      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <strong>{selected.length} selected</strong>
        <Form.Select
          aria-label="New category for selected vehicles"
          style={{ width: 'auto' }}
          value={newType}
          disabled={saving}
          onChange={(e) => setNewType(e.target.value)}
        >
          <option value="">-- New Category --</option>
          {vehicleTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </Form.Select>
        <Button
          variant="success"
          disabled={busy || !selected.length || !newType}
          onClick={() => changeCategory(selected, newType)}
        >
          {saving ? 'Saving...' : 'Change Selected'}
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="table-responsive">
        <Table bordered hover className="align-middle">
          <thead>
            <tr>
              <th>
                <Form.Check
                  aria-label="Select all vehicles on this page"
                  checked={allSelected}
                  disabled={busy || !vehicles.length}
                  onChange={() => setSelected(allSelected ? [] : vehicles.map((v) => v.id))}
                />
              </th>
              <th>#</th>
              <th>Vehicle No</th>
              <th>Make & Model</th>
              <th>Owner</th>
              <th>Mobile</th>
              <th>Current</th>
              <th>Change To</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={8} className="text-center py-4"><Spinner animation="border" size="sm" /> Loading...</td></tr>
            )}
            {!loading && !error && vehicles.length === 0 && (
              <tr><td colSpan={8} className="text-center py-4 text-muted">No vehicles found.</td></tr>
            )}
            {!loading && vehicles.map((v, i) => (
              <tr key={v.id}>
                <td>
                  <Form.Check
                    aria-label={`Select ${v.registration_no}`}
                    checked={selected.includes(v.id)}
                    disabled={saving}
                    onChange={() => toggle(v.id)}
                  />
                </td>
                <td>{(meta?.from ?? 1) + i}</td>
                <td className="fw-semibold">{v.registration_no}</td>
                <td>{v.make_model || '-'}</td>
                <td><Link to={`/citizens/${v.citizen_id}`}>{v.citizen?.name || '-'}</Link></td>
                <td>{v.citizen?.mobile || '-'}</td>
                <td><Badge bg="secondary">{v.type || 'None'}</Badge></td>
                <td>
                  <Form.Select
                    size="sm"
                    aria-label={`Change category of ${v.registration_no}`}
                    value=""
                    disabled={saving}
                    onChange={(e) => changeCategory([v.id], e.target.value)}
                  >
                    <option value="">Change...</option>
                    {vehicleTypes.filter((t) => t !== v.type).map((t) => <option key={t} value={t}>{t}</option>)}
                  </Form.Select>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      {meta && meta.total > 0 && (
        <div className="d-flex justify-content-between align-items-center">
          <span className="small text-muted">Showing {meta.from}-{meta.to} of {meta.total}</span>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-secondary" disabled={busy || page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="outline-secondary" disabled={busy || page >= meta.last_page} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </Container>
  );
}
