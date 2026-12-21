from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAdministrator(BasePermission):
    """Allows access strictly to Administrator accounts."""

    message = 'Administrator privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_admin)


class IsAdminOrEditor(BasePermission):
    """Allows Administrators and Editors full access."""

    message = 'Administrator or Editor privileges are required for this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.can_manage_all_content
        )


class IsAdminOrEditorOrReadOnly(BasePermission):
    """Authenticated users can read; only Administrators and Editors can write."""

    message = 'Only Administrators and Editors can modify this resource.'

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return request.user.can_manage_taxonomy


class CanManageArticle(BasePermission):
    """
    Administrators and Editors can manage all articles.
    Authors can create articles and modify/delete only their own articles.
    """

    message = 'You do not have permission to modify this article.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if request.user.can_manage_all_content:
            return True
        return obj.author_id == request.user.id


class CanManageMedia(BasePermission):
    """
    Administrators and Editors can manage any uploaded file.
    Authors can upload files and edit/delete only their own uploads.
    """

    message = 'You do not have permission to modify this media item.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if request.user.can_manage_all_content:
            return True
        return obj.uploaded_by_id == request.user.id
