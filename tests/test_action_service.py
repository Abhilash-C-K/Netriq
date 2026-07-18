import unittest
from unittest.mock import patch, MagicMock
from bson import ObjectId

# Adjust path to import src
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import src.services.action_service as action_service

class TestActionService(unittest.TestCase):

    @patch('src.services.action_service.ai_feedback_collection')
    def test_record_ai_feedback_correct_threat(self, mock_feedback_coll):
        # AI prediction: Attack, Analyst action: Blocked => Feedback: Correct
        doc = {"_id": "threat_123", "prediction": "Attack", "confidence": 95.0, "source_ip": "10.0.0.1"}
        action_service.record_ai_feedback(doc, "Blocked", "analyst_jack")
        
        # Verify insert_one was called with Correct feedback
        mock_feedback_coll.insert_one.assert_called_once()
        inserted_data = mock_feedback_coll.insert_one.call_args[0][0]
        self.assertEqual(inserted_data["feedback"], "Correct")
        self.assertEqual(inserted_data["analyst_action"], "Blocked")

    @patch('src.services.action_service.ai_feedback_collection')
    def test_record_ai_feedback_false_positive(self, mock_feedback_coll):
        # AI prediction: Attack, Analyst action: Whitelisted => Feedback: False Positive
        doc = {"_id": "threat_123", "prediction": "Attack", "confidence": 95.0, "source_ip": "10.0.0.1"}
        action_service.record_ai_feedback(doc, "Verified Safe", "analyst_jack")
        
        inserted_data = mock_feedback_coll.insert_one.call_args[0][0]
        self.assertEqual(inserted_data["feedback"], "False Positive")

    @patch('src.services.action_service.broadcast_threat')
    @patch('src.services.action_service.threat_collection')
    @patch('src.services.action_service.blocked_ips_collection')
    @patch('src.services.action_service.whitelist_ips_collection')
    @patch('src.services.action_service.incident_collection')
    @patch('src.services.action_service.audit_collection')
    @patch('src.services.action_service.ai_feedback_collection')
    def test_block_threat(self, mock_feedback, mock_audit, mock_incidents, mock_whitelist, mock_blocked, mock_threats, mock_broadcast):
        # Setup mock threat log
        threat_id = ObjectId()
        mock_threats.find_one.return_value = {
            "_id": threat_id,
            "source_ip": "10.0.0.99",
            "prediction": "Attack",
            "confidence": 99.0,
            "incident_id": "INC-2026-0002"
        }
        
        # Perform action
        result = action_service.block_threat(str(threat_id), "analyst_jack", "malicious traffic detected")
        
        # Verify success response
        self.assertTrue(result["success"])
        
        # Verify threat updated in DB
        mock_threats.update_one.assert_called_once()
        update_set = mock_threats.update_one.call_args[0][1]["$set"]
        self.assertEqual(update_set["status"], "Blocked")
        self.assertEqual(update_set["handled_by"], "analyst_jack")
        
        # Verify block IP upserted
        mock_blocked.update_one.assert_called_once()
        blocked_set = mock_blocked.update_one.call_args[0][1]["$set"]
        self.assertEqual(blocked_set["ip"], "10.0.0.99")
        self.assertTrue(blocked_set["active"])
        
        # Verify whitelist deleted
        mock_whitelist.delete_one.assert_called_once_with({"ip": "10.0.0.99"})
        
        # Verify associated open incidents updated to Resolved
        mock_incidents.update_many.assert_called_once()
        self.assertEqual(mock_incidents.update_many.call_args[0][0]["source_ip"], "10.0.0.99")

if __name__ == '__main__':
    unittest.main()
