rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // --- Funciones auxiliares ---
    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    function isAdmin() {
      return isSignedIn() && request.auth.token.admin == true;
    }

    function hasRequiredFields(fields) {
      return request.resource.data.keys().hasAll(fields);
    }

    function immutableField(field) {
      return !(field in request.resource.data) ||
             request.resource.data[field] == resource.data[field];
    }

    // --- Perfiles y configuración por usuario ---
    match /users/{userId} {
      allow read: if isOwner(userId) || isAdmin();

      allow create: if isOwner(userId)
        && hasRequiredFields(['displayName', 'createdAt'])
        && request.resource.data.displayName is string
        && request.resource.data.displayName.size() > 0
        && request.resource.data.displayName.size() <= 120;

      allow update: if (isOwner(userId) || isAdmin())
        && immutableField('createdAt')
        && request.resource.data.displayName is string
        && request.resource.data.displayName.size() > 0
        && request.resource.data.displayName.size() <= 120;

      allow delete: if isAdmin();

      // Subcolecciones privadas del usuario (ej. preferencias o sesiones)
      match /privateItems/{docId} {
        allow read, write: if isOwner(userId) || isAdmin();
      }
    }

    // --- Registros o elementos operativos pertenecientes a un usuario ---
    match /records/{recordId} {
      allow read: if isSignedIn()
        && (resource.data.ownerId == request.auth.uid || isAdmin());

      allow create: if isSignedIn()
        && hasRequiredFields(['ownerId', 'title', 'status'])
        && request.resource.data.ownerId == request.auth.uid
        && request.resource.data.title is string
        && request.resource.data.title.size() > 0
        && request.resource.data.title.size() <= 200
        && request.resource.data.status in ['draft', 'active', 'archived'];

      allow update: if isSignedIn()
        && (resource.data.ownerId == request.auth.uid || isAdmin())
        && immutableField('ownerId')
        && request.resource.data.status in ['draft', 'active', 'archived'];

      allow delete: if isSignedIn()
        && (resource.data.ownerId == request.auth.uid || isAdmin());
    }

    // --- Catálogos o configuraciones globales de solo lectura para clientes ---
    match /catalogs/{docId} {
      allow read: if isSignedIn();
      allow write: if isAdmin();
    }

    // --- Denegación explícita por defecto para cualquier otra ruta ---
    match /{document=**} {
      allow read, write: if false;
    }
  }
}