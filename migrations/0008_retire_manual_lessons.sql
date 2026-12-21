-- Remove the retired manually entered lesson records.
-- Specialist learning now uses independently evaluated outcomes in agent_specialists.lessons_json.
DELETE FROM agent_lessons;
