"""How each row looks as JSON. The names follow the class diagram.

Majors, courses, chapters and concepts are known to the game by their short
codes ('se', 'ds201', 'c1', 'bigo'), so the API uses the code as the id.
"""

DELETED_ACCOUNT = {"userId": None, "name": "Deleted account"}


def user_record(user):
    """A User as the screens see it. The password hash never leaves the server."""
    return {"userId": str(user.user_id), "name": user.name, "email": user.email, "role": user.role, "active": user.is_active}


def player_record(player):
    """A PlayerLearner: the User fields plus the player's own choices."""
    return {
        **user_record(player.user),
        "displayName": player.display_name,
        "characterType": player.character_type,
        "language": player.language,
        "majorId": player.major.code if player.major else None,
        "setupDone": player.first_login_done,
        "look": {"skinTone": player.skin_tone, "hairStyle": player.hair_style, "hairColour": player.hair_color},
        "level": player.level,
        "xp": player.xp,
    }


def major_record(major):
    return {"majorId": major.code, "name": major.name}


def course_record(course):
    open_to = [course.major.code] + [major.code for major in course.shared_majors]
    return {"courseId": course.game_code, "majorId": course.major.code, "code": course.code, "title": course.title, "openToMajors": open_to}


def chapter_record(chapter):
    return {
        "courseId": chapter.course.game_code,
        "chapterId": chapter.code,
        "title": chapter.title,
        "order": chapter.chapter_order,
        "conceptMapConfirmed": chapter.concept_map_confirmed,
    }


def concept_record(concept):
    return {
        "conceptId": concept.code,
        "courseId": concept.chapter.course.game_code,
        "chapterId": concept.chapter.code,
        "name": concept.name,
        "difficulty": concept.difficulty,
        "prerequisites": [needed.code for needed in concept.prerequisites],
    }


def staff_name(user):
    return {"userId": str(user.user_id), "name": user.name} if user else DELETED_ACCOUNT


def material_record(material):
    """A CourseMaterial. fileUrl stays empty: a link to open the file is asked for separately."""
    return {
        "materialId": str(material.material_id),
        "fileName": material.file_name,
        "sizeBytes": material.file_size,
        "courseId": material.course.game_code,
        "chapterId": material.chapter.code if material.chapter else None,
        "use": material.material_use,
        "status": material.status,
        "comment": material.comment,
        "previousComment": material.replaces.comment if material.replaces else None,
        "uploadedBy": staff_name(material.uploader),
        "reviewedBy": staff_name(material.reviewer) if material.reviewed_by else None,
        "uploadedAt": material.uploaded_at.isoformat() if material.uploaded_at else None,
        "fileUrl": None,
    }


def notice_record(notification):
    return {
        "noticeId": str(notification.notification_id),
        "materialId": str(notification.material_id) if notification.material_id else None,
        "text": notification.message,
        "read": notification.is_read,
    }
