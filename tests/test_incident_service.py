import unittest
from unittest.mock import patch, MagicMock
import datetime
from bson import ObjectId

# Adjust path to import src
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import src.services.incident_service as incident_service

class TestIncidentService(unittest.TestCase):
    
    def test_serialize_doc(self):
        # Sample doc with datetime and ObjectId
        obj_id = ObjectId()
        now = datetime.datetime(2026, 7, 18, 12, 0, 0)
        doc = {
            "_id": obj_id,
            "name": "Test Incident",
            "created_at": now,
            "comments": [
                {"_id": obj_id, "timestamp": now, "text": "hello"}
            ]
        }
        
        serialized = incident_service._serialize_doc(doc)
        
        self.assertEqual(serialized["_id"], str(obj_id))
        self.assertEqual(serialized["created_at"], now.isoformat() + "Z")
        self.assertEqual(serialized["comments"][0]["_id"], str(obj_id))
        self.assertEqual(serialized["comments"][0]["timestamp"], now.isoformat() + "Z")

    @patch('src.services.incident_service.incident_collection')
    def test_generate_incident_id_new(self, mock_collection):
        # Case when no incidents exist in the collection
        mock_collection.find_one.return_value = None
        
        inc_id = incident_service.generate_incident_id()
        current_year = datetime.datetime.utcnow().year
        self.assertEqual(inc_id, f"INC-{current_year}-0001")

    @patch('src.services.incident_service.incident_collection')
    def test_generate_incident_id_increment(self, mock_collection):
        # Case when incidents exist, verify increment
        current_year = datetime.datetime.utcnow().year
        mock_collection.find_one.return_value = {"incident_id": f"INC-{current_year}-0005"}
        
        inc_id = incident_service.generate_incident_id()
        self.assertEqual(inc_id, f"INC-{current_year}-0006")

    @patch('src.websocket.manager.broadcast_incident_update')
    @patch('src.services.incident_service.incident_collection')
    @patch('src.services.incident_service.get_incident_by_id')
    def test_create_incident(self, mock_get_by_id, mock_collection, mock_broadcast):
        # Stub the ID generation inside generate_incident_id
        current_year = datetime.datetime.utcnow().year
        mock_collection.find_one.return_value = None
        
        data = {
            "title": "SQL Injection Alert",
            "attack_type": "SQL Injection",
            "severity": "High",
            "source_ip": "10.0.0.5",
            "target_ip": "10.0.0.2",
            "risk_score": 92.5
        }
        
        mock_get_by_id.return_value = {"incident_id": f"INC-{current_year}-0001", "title": "SQL Injection Alert"}
        
        result = incident_service.create_incident(data)
        
        # Verify collection insert was called
        mock_collection.insert_one.assert_called_once()
        # Verify websocket broadcast happened
        mock_broadcast.assert_called_once_with(f"INC-{current_year}-0001", "incident_created")
        # Verify returned result
        self.assertEqual(result["title"], "SQL Injection Alert")

    @patch('src.websocket.manager.broadcast_incident_update')
    @patch('src.services.incident_service.incident_collection')
    def test_add_timeline_event(self, mock_collection, mock_broadcast):
        incident_service.add_timeline_event("INC-2026-0001", "Investigation Started", "Analyst checked logs")
        
        # Verify database update_one was called
        mock_collection.update_one.assert_called_once()
        mock_broadcast.assert_called_once_with("INC-2026-0001", "incident_updated")

if __name__ == '__main__':
    unittest.main()
