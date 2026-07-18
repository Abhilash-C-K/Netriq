"""
NETRIQ V2
Authentication seeding services
"""

from datetime import datetime
from src.auth.password import hash_password


def seed_users(db):
    """
    Checks if users collection exists and seeds default accounts:
    - admin / admin123 (Admin)
    - analyst / analyst123 (SOC Analyst)
    - viewer / viewer123 (Viewer)
    """
    if db is None:
        return

    from src.utils.logger import get_logger
    logger = get_logger("src.auth")

    user_collection = db["users"]
    
    # If the collection doesn't exist or is empty, seed default accounts
    if user_collection.count_documents({}) == 0:
        logger.info("Seeding default database users...")
        
        users = [
            {
                "username": "admin",
                "password": hash_password("admin123"),
                "role": "Admin",
                "created_at": datetime.utcnow()
            },
            {
                "username": "analyst",
                "password": hash_password("analyst123"),
                "role": "SOC Analyst",
                "created_at": datetime.utcnow()
            },
            {
                "username": "viewer",
                "password": hash_password("viewer123"),
                "role": "Viewer",
                "created_at": datetime.utcnow()
            }
        ]
        
        user_collection.insert_many(users)
        logger.info("Successfully seeded 3 default accounts!")

    # Check and dynamically insert the user's email if not already present
    if user_collection.find_one({"username": "abhilashiedctly@gmail.com"}) is None:
        user_collection.insert_one({
            "username": "abhilashiedctly@gmail.com",
            "password": hash_password("admin123"),
            "role": "Admin",
            "created_at": datetime.utcnow()
        })
        logger.info("Successfully seeded user email abhilashiedctly@gmail.com as Admin!")
